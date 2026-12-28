import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as schema from '../../server/database/schema'
import { freshDb, type TestDb } from './helpers/mcp'

const resend = vi.hoisted(() => ({ keys: [] as string[], sent: [] as Record<string, string>[], error: null as { message: string } | null }))
vi.mock('resend', () => ({
  Resend: class {
    constructor(key: string) {
      resend.keys.push(key)
    }

    emails = {
      send: async (mail: Record<string, string>) => {
        resend.sent.push(mail)
        return { error: resend.error }
      },
    }
  },
}))

const FROM = 'Mich Pizza <atelier@mich-pizza.fr>'
const ACCEPTED = { ok: true, message: 'Si cette adresse est autorisée, un lien de connexion vient d\'être envoyé.' }

/** Le vrai gestionnaire de connexion : seuls les auto-imports de Nitro sont simulés. */
describe('demande de lien magique', () => {
  let db: TestDb
  let ask: (body: unknown) => Promise<unknown>
  let readOutbox: () => { to: string, subject: string, text: string, at: string }[]
  let apiKey: string

  beforeEach(async () => {
    vi.resetModules()
    vi.spyOn(console, 'info').mockImplementation(() => {})
    Object.assign(resend, { keys: [], sent: [], error: null })
    apiKey = 're_test'
    db = await freshDb()
    await db.insert(schema.users).values([
      { email: 'jeremy@exemple.fr', name: 'Jérémy', role: 'owner' },
      { email: 'piege@exemple.fr', name: '<b>L\'ami</b> & "co"', role: 'editor' },
    ])
    vi.stubGlobal('defineEventHandler', (handler: unknown) => handler)
    vi.stubGlobal('readValidatedBody', async (event: { body: unknown }, parse: (body: unknown) => unknown) => parse(event.body))
    vi.stubGlobal('readyDb', async () => db)
    vi.stubGlobal('getRequestURL', () => new URL('https://www.mich-pizza.fr/api/auth/magic-link'))
    vi.stubGlobal('useRuntimeConfig', () => ({ resend: { apiKey, from: FROM } }))
    vi.stubGlobal('createError', (error: object) => Object.assign(new Error('http'), error))
    const mailer = await import('../../server/utils/mailer')
    for (const [name, value] of Object.entries({ ...mailer, ...await import('../../server/utils/crypto') })) vi.stubGlobal(name, value)
    const { default: devOutbox } = await import('../../server/api/auth/dev-outbox.get')
    readOutbox = devOutbox as unknown as typeof readOutbox
    const { default: handler } = await import('../../server/api/auth/magic-link.post')
    ask = body => (handler as unknown as (event: unknown) => Promise<unknown>)({ body })
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it('envoie par Resend le même e-mail, au caractère près', async () => {
    expect(await ask({ email: 'Jeremy@exemple.fr', redirect: '/atelier/carte' })).toEqual(ACCEPTED)

    expect(resend.keys).toEqual(['re_test'])
    expect(resend.sent).toHaveLength(1)
    const token = resend.sent[0]!.text!.match(/token=([\w-]+)/)![1]!
    const url = `https://www.mich-pizza.fr/api/auth/verify?token=${token}`
    expect(resend.sent[0]).toEqual({
      from: FROM,
      to: 'jeremy@exemple.fr',
      subject: 'Connexion à l\'atelier Mich Pizza',
      text: `Bonjour Jérémy,\n\nVoici votre lien de connexion (valable 15 minutes, utilisable une seule fois) :\n${url}\n\nSi vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail.`,
      html: `<div style="font-family:Inter,Arial,sans-serif;max-width:480px;margin:auto;padding:32px;background:#0e1011;color:#fcf7ee;border-radius:16px">
<p style="letter-spacing:.28em;text-transform:uppercase;font-size:12px;color:#e0aa3e;margin:0 0 16px">Mich Pizza · Atelier</p>
<p>Bonjour Jérémy,</p>
<p>Voici votre lien de connexion, valable 15 minutes et utilisable une seule fois.</p>
<p style="margin:28px 0"><a href="${url}" style="background:#e0aa3e;color:#0e1011;padding:14px 22px;border-radius:999px;text-decoration:none;font-weight:600">Se connecter</a></p>
<p style="font-size:12px;color:#a9a49b">Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail.</p></div>`,
    })

    const [link] = await db.select().from(schema.magicLinks)
    expect(link).toMatchObject({ email: 'jeremy@exemple.fr', redirect: '/atelier/carte', usedAt: null })
    expect(link!.tokenHash).not.toContain(token)
    const minutes = (Date.parse(link!.expiresAt) - Date.now()) / 60_000
    expect(minutes).toBeGreaterThan(14)
    expect(minutes).toBeLessThanOrEqual(15)
  })

  it('garde l’origine de la demande, même en production', async () => {
    vi.stubEnv('VERCEL_ENV', 'production')
    vi.stubGlobal('getSiteConfig', () => ({ url: 'https://autre.exemple' }))
    await ask({ email: 'jeremy@exemple.fr' })
    expect(resend.sent[0]!.text).toContain('https://www.mich-pizza.fr/api/auth/verify?token=')
  })

  it('répond pareil pour une adresse inconnue, sans rien envoyer', async () => {
    expect(await ask({ email: 'inconnu@exemple.fr' })).toEqual(ACCEPTED)
    expect(resend.sent).toHaveLength(0)
    expect(await db.select().from(schema.magicLinks)).toHaveLength(0)
  })

  it('refuse la quatrième demande en quinze minutes', async () => {
    for (let i = 0; i < 3; i++) await ask({ email: 'jeremy@exemple.fr' })
    await expect(ask({ email: 'jeremy@exemple.fr' })).rejects.toMatchObject({
      statusCode: 429,
      statusMessage: 'Trop de demandes. Réessayez dans quelques minutes.',
    })
    expect(resend.sent).toHaveLength(3)
  })

  it('signale un échec de Resend', async () => {
    resend.error = { message: 'domaine non vérifié' }
    await expect(ask({ email: 'jeremy@exemple.fr' })).rejects.toMatchObject({
      statusCode: 502,
      statusMessage: 'Envoi de l\'e-mail impossible : domaine non vérifié',
    })
  })

  it('écrit dans la boîte de développement sans clé Resend, dix messages au plus', async () => {
    apiKey = ''
    expect(await ask({ email: 'jeremy@exemple.fr' })).toEqual(ACCEPTED)
    expect(resend.sent).toHaveLength(0)
    vi.stubEnv('NUXT_E2E_OUTBOX', '1')
    expect(readOutbox()).toHaveLength(1)
    expect(Object.keys(readOutbox()[0]!)).toEqual(['to', 'subject', 'text', 'at'])
    expect(readOutbox()[0]!.text).toContain('/api/auth/verify?token=')

    for (let i = 0; i < 12; i++) {
      await db.delete(schema.magicLinks)
      await ask({ email: 'piege@exemple.fr' })
    }
    expect(readOutbox()).toHaveLength(10)
    expect(readOutbox()[0]!.to).toBe('piege@exemple.fr')
  })

  it('n’affiche jamais le lien dans les journaux de production', async () => {
    vi.stubEnv('VERCEL', '1')
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    apiKey = ''
    await ask({ email: 'jeremy@exemple.fr' })
    expect(console.info).not.toHaveBeenCalled()
    expect(warn).toHaveBeenCalledTimes(1)
    expect(String(warn.mock.calls[0]![0])).not.toContain('token=')
  })

  it('échappe le nom dans le HTML', async () => {
    await ask({ email: 'piege@exemple.fr' })
    expect(resend.sent[0]!.html).toContain('<p>Bonjour &lt;b&gt;L&#39;ami&lt;/b&gt; &amp; &quot;co&quot;,</p>')
    expect(resend.sent[0]!.text).toContain('Bonjour <b>L\'ami</b> & "co",')
  })
})
