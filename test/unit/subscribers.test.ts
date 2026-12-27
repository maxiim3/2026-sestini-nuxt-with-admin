import { readFile } from 'node:fs/promises'
import { createClient } from '@libsql/client'
import { drizzle } from 'drizzle-orm/libsql'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { runMigrations } from '../../server/database/migrate'
import * as schema from '../../server/database/schema'
import {
  joinNewsletter,
  listSubscribers,
  subscribeEmail,
  subscribeSchema,
  subscribersToCsv,
  unsubscribeByToken,
} from '../../server/services/subscribers'
import { publicMailContext } from '../../server/utils/mailer'
import { testMail } from './helpers/mail'

async function freshDb() {
  const client = createClient({ url: ':memory:' })
  await runMigrations(client, name => readFile(new URL(`../../server/database/migrations/${name}`, import.meta.url), 'utf8'))
  return drizzle(client, { schema })
}

describe('collecte d’emails', () => {
  let db: Awaited<ReturnType<typeof freshDb>>
  beforeEach(async () => {
    vi.spyOn(console, 'info').mockImplementation(() => {})
    db = await freshDb()
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('inscrit une nouvelle adresse normalisée avec sa ville préférée', async () => {
    const res = await subscribeEmail(db, {
      email: '  Client.Test@Example.COM ',
      preferredCity: 'pignan',
      source: 'home_club',
    })
    expect(res.status).toBe('subscribed')
    expect(res.email).toBe('client.test@example.com')

    const rows = await listSubscribers(db)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({
      email: 'client.test@example.com',
      preferredCity: 'pignan',
      source: 'home_club',
      status: 'active',
    })
  })

  it('reste idempotent sur un doublon actif et met à jour la ville si fournie', async () => {
    await subscribeEmail(db, { email: 'client@example.com', preferredCity: 'pignan' })
    const second = await subscribeEmail(db, { email: 'CLIENT@example.com', preferredCity: 'vic-la-gardiole' })
    expect(second.status).toBe('already_subscribed')

    const rows = await listSubscribers(db)
    expect(rows).toHaveLength(1)
    expect(rows[0]?.preferredCity).toBe('vic-la-gardiole')
  })

  it('envoie la bienvenue, dont le lien désinscrit, puis accepte la réinscription', async () => {
    const mail = testMail()
    const join = (source?: string) => joinNewsletter(db, { email: 'client@example.com', source }, mail.context)

    expect(await join()).toBe('subscribed')
    expect(mail.outbox).toHaveLength(1)
    expect(mail.outbox[0]!.subject).toBe('Bienvenue dans le Club du Camion · Mich Pizza')
    const token = mail.received('client@example.com', '/api/public/unsubscribe\\?token=')
    expect(mail.outbox[0]!.html).toContain(`<a href="https://www.mich-pizza.fr/api/public/unsubscribe?token=${token}">`)

    expect(await join()).toBe('already_subscribed')
    expect(mail.outbox).toHaveLength(1)

    expect(await unsubscribeByToken(db, 'jeton-inconnu')).toBe(false)
    expect(await unsubscribeByToken(db, token)).toBe(true)
    expect((await listSubscribers(db))[0]?.status).toBe('unsubscribed')

    expect(await join('modal')).toBe('reactivated')
    expect(mail.outbox).toHaveLength(2)
    expect((await listSubscribers(db))[0]).toMatchObject({ status: 'active', source: 'modal' })
  })

  it('garde l’inscription quand l’envoi de la bienvenue échoue', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const mail = testMail()
    mail.failing.add('client@example.com')
    expect(await joinNewsletter(db, { email: 'client@example.com' }, mail.context)).toBe('subscribed')
    expect(await listSubscribers(db)).toHaveLength(1)
    expect(warn).toHaveBeenCalledOnce()
  })

  it('rejette une adresse invalide et neutralise les cellules CSV dangereuses', async () => {
    expect(subscribeSchema.safeParse({ email: 'pas-un-email' }).success).toBe(false)
    await subscribeEmail(db, { email: 'ok@example.com', source: '=SUM(A1)' })
    const csv = subscribersToCsv(await listSubscribers(db))
    expect(csv).toContain('"\'=SUM(A1)"')
    expect(csv.split('\n')).toHaveLength(2)
  })
})

describe('origine des liens dans les e-mails publics', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it('suit NUXT_SITE_URL en production et la requête ailleurs', () => {
    vi.stubGlobal('useRuntimeConfig', () => ({ resend: { apiKey: '' } }))
    vi.stubGlobal('getSiteConfig', () => ({ url: 'https://www.mich-pizza.fr/' }))
    vi.stubGlobal('getRequestURL', () => new URL('https://apercu.vercel.app/api/public/subscribe'))
    for (const [env, origin] of [['production', 'https://www.mich-pizza.fr'], ['preview', 'https://apercu.vercel.app'], ['', 'https://apercu.vercel.app']] as const) {
      vi.stubEnv('VERCEL_ENV', env)
      expect(publicMailContext({} as never).origin).toBe(origin)
    }
  })
})
