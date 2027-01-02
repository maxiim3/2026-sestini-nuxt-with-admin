import { mkdtemp, rm, writeFile, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as schema from '../../server/database/schema'
import { seedDatabase } from '../../server/database/seed'
import {
  handleAppeler,
  handleContestActive,
  handleContestBySlug,
  handleContestConfirm,
  handleContestConfirmPreview,
  handleContestGain,
  handleContestParticipate,
  handleLlmsTxt,
  handleMedia,
  handlePrintData,
  handlePublicSeo,
  handlePublicSite,
  handlePublicSubscribe,
  handlePublicUnsubscribe,
  handlePublicWidget,
  handleRobotsTxt,
  handleSitemapXml,
} from '../../server/http/public'
import { readEnv } from '../../server/utils/env'
import { createRateLimit } from '../../server/utils/public-form'
import { guardRequest } from '../../server/utils/site-guard'
import { readLocalMedia } from '../../server/utils/storage'
import { LLMS_TXT_DISABLED, NOINDEX_ROBOTS_HEADER } from '../../shared/domain/indexation'
import { isoDateInParis } from '../../shared/domain/dates'
import { freshDb } from './helpers/mcp'
import { testMail } from './helpers/mail'

async function seededDb() {
  const db = await freshDb()
  await seedDatabase(db, { seedDefaultContest: false })
  return db
}

const prelaunchEnv = readEnv({ SITE_URL: 'https://www.mich-pizza.fr', MICH_SITE_LIVE: 'false' })
const liveEnv = readEnv({ SITE_URL: 'https://www.mich-pizza.fr', MICH_SITE_LIVE: 'true' })

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
})

describe('garde middleware HTTP (sécurité, SEO, redirections, concours dormants)', () => {
  it('ajoute les en-têtes de sécurité et X-Robots-Tag noindex avant lancement', async () => {
    const req = new Request('https://www.mich-pizza.fr/la-carte')
    const res = await guardRequest(req, async () => new Response('ok'), prelaunchEnv)
    expect(res.status).toBe(200)
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff')
    expect(res.headers.get('Referrer-Policy')).toBe('strict-origin-when-cross-origin')
    expect(res.headers.get('X-Frame-Options')).toBe('SAMEORIGIN')
    expect(res.headers.get('Permissions-Policy')).toBe('camera=(), microphone=(), geolocation=()')
    expect(res.headers.get('X-Robots-Tag')).toBe(NOINDEX_ROBOTS_HEADER)
  })

  it('retire X-Robots-Tag global quand MICH_SITE_LIVE=true', async () => {
    const res = await guardRequest(
      new Request('https://www.mich-pizza.fr/la-carte'),
      async () => new Response('ok'),
      liveEnv,
    )
    expect(res.headers.get('X-Robots-Tag')).toBeNull()
  })

  it.each([
    '/mcp',
    '/print/carte',
    '/api/agent/media',
    '/api/admin/users',
    '/api/print/carte',
    '/atelier',
    '/atelier/carte',
    '/api/public/contests/active',
  ])('applique Cache-Control: no-store sur %s', async (path) => {
    const res = await guardRequest(
      new Request(`https://www.mich-pizza.fr${path}`),
      async () => new Response('ok'),
      liveEnv,
    )
    expect(res.headers.get('Cache-Control')).toBe('no-store')
  })

  it.each([
    '/images/accueil-four.webp',
    '/icons/icon-192.png',
    '/brand/logo.svg',
  ])('applique un cache immuable sur %s', async (path) => {
    const res = await guardRequest(
      new Request(`https://www.mich-pizza.fr${path}`),
      async () => new Response('bytes'),
      liveEnv,
    )
    expect(res.headers.get('Cache-Control')).toBe('public, max-age=31536000, immutable')
  })

  it.each([
    ['/home?ref=qr', '/?ref=qr'],
    ['/accueil?a=1&b=2', '/?a=1&b=2'],
    ['/en/pignan?utm=1', '/pignan?utm=1'],
    ['/es/vic-la-gardiole', '/vic-la-gardiole'],
    ['/it/villeneuve-les-maguelone?x=1', '/villeneuve-les-maguelone?x=1'],
    ['/en/faq', '/faq'],
    ['/es/savoir-faire', '/savoir-faire'],
    ['/it/montpellier-et-alentours?src=g', '/montpellier-et-alentours?src=g'],
  ])('redirige en 301 %s vers %s en conservant la query string', async (from, to) => {
    const next = vi.fn(async () => new Response('should not run'))
    const res = await guardRequest(new Request(`https://www.mich-pizza.fr${from}`), next, liveEnv)
    expect(res.status).toBe(301)
    expect(res.headers.get('Location')).toBe(`https://www.mich-pizza.fr${to}`)
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff')
    expect(next).not.toHaveBeenCalled()
  })

  it.each([
    '/jeu/noel-2026',
    '/en/jeu/noel-2026',
    '/confirmer/abc',
    '/es/confirmer/abc',
    '/gain/ABCD-EFGH',
    '/reglement-jeu/noel-2026',
  ])('bloque en 404 la route concours dormante %s', async (path) => {
    const next = vi.fn(async () => new Response('should not run'))
    const res = await guardRequest(new Request(`https://www.mich-pizza.fr${path}`), next, liveEnv)
    expect(res.status).toBe(404)
    expect(res.headers.get('Cache-Control')).toBe('no-store')
    expect(next).not.toHaveBeenCalled()
  })
})

describe('endpoints SEO & IA (robots.txt, sitemap.xml, llms.txt)', () => {
  it('bloque l’indexation sur robots.txt, sitemap.xml et llms.txt quand MICH_SITE_LIVE=false', async () => {
    const robots = handleRobotsTxt(prelaunchEnv)
    expect(robots.status).toBe(200)
    expect(await robots.text()).toBe('User-agent: *\nDisallow: /\n')
    expect(robots.headers.get('Cache-Control')).toBe('no-store')
    expect(robots.headers.get('X-Robots-Tag')).toBe(NOINDEX_ROBOTS_HEADER)

    const sitemap = await handleSitemapXml(new Request('https://www.mich-pizza.fr/sitemap.xml'), { env: prelaunchEnv })
    expect(sitemap.status).toBe(404)
    expect(sitemap.headers.get('Cache-Control')).toBe('no-store')
    expect(sitemap.headers.get('X-Robots-Tag')).toBe(NOINDEX_ROBOTS_HEADER)

    const llms = await handleLlmsTxt(new Request('https://www.mich-pizza.fr/llms.txt'), undefined, { env: prelaunchEnv })
    expect(llms.status).toBe(200)
    expect(await llms.text()).toBe(LLMS_TXT_DISABLED)
    expect(llms.headers.get('Cache-Control')).toBe('no-store')
    expect(llms.headers.get('X-Robots-Tag')).toBe(NOINDEX_ROBOTS_HEADER)
  })

  it('génère robots.txt, sitemap.xml hreflang et llms.txt multilingue quand MICH_SITE_LIVE=true', async () => {
    const db = await seededDb()
    const robotsText = await handleRobotsTxt(liveEnv).text()
    expect(robotsText).toContain('Allow: /')
    expect(robotsText).toContain('Disallow: /atelier')
    expect(robotsText).toContain('Disallow: /mcp')
    expect(robotsText).toContain('Disallow: /print')
    expect(robotsText).toContain('User-agent: GPTBot')
    expect(robotsText).toContain('Sitemap: https://www.mich-pizza.fr/sitemap.xml')

    const sitemapRes = await handleSitemapXml(new Request('https://www.mich-pizza.fr/sitemap.xml'), { getDb: async () => db, env: liveEnv })
    expect(sitemapRes.status).toBe(200)
    expect(sitemapRes.headers.get('Content-Type')).toContain('application/xml')
    const xml = await sitemapRes.text()
    expect(xml).toContain('<loc>https://www.mich-pizza.fr/</loc>')
    expect(xml).toContain('hreflang="en-GB" href="https://www.mich-pizza.fr/en/menu"')
    expect(xml).toContain('hreflang="es-ES" href="https://www.mich-pizza.fr/es/carta"')
    expect(xml).toContain('hreflang="it-IT" href="https://www.mich-pizza.fr/it/dove-siamo"')
    expect(xml).toContain('<loc>https://www.mich-pizza.fr/pignan</loc>')
    expect(xml).toContain('<loc>https://www.mich-pizza.fr/faq</loc>')
    expect(xml).not.toContain('/mentions-legales')
    expect(xml).not.toContain('/atelier')
    expect(xml).not.toContain('/print')

    const frLlms = await handleLlmsTxt(new Request('https://www.mich-pizza.fr/llms.txt'), undefined, { getDb: async () => db, env: liveEnv })
    expect(frLlms.status).toBe(200)
    expect(frLlms.headers.get('Cache-Control')).toContain('s-maxage=600')
    expect(await frLlms.text()).toContain('# Mich Pizza')

    const enLlms = await handleLlmsTxt(new Request('https://www.mich-pizza.fr/en/llms.txt'), 'en', { getDb: async () => db, env: liveEnv })
    expect(enLlms.status).toBe(200)
    expect(await enLlms.text()).toContain('# Mich Pizza')

    const deLlms = await handleLlmsTxt(new Request('https://www.mich-pizza.fr/de/llms.txt'), 'de', { getDb: async () => db, env: liveEnv })
    expect(deLlms.status).toBe(404)
  })
})

describe('endpoints publics (appeler, media, site, seo, widget, subscribe, print, contests)', () => {
  it('/appeler redirige en 302 vers le numéro E.164 actif', async () => {
    const db = await seededDb()
    const res = await handleAppeler({ getDb: async () => db })
    expect(res.status).toBe(302)
    expect(res.headers.get('Location')).toMatch(/^tel:\+33\d{9}$/)
  })

  it('/media/[...path] sert un fichier local et bloque toute traversée de chemin', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'mich-media-'))
    try {
      await mkdir(join(dir, 'medias'), { recursive: true })
      await writeFile(join(dir, 'medias', 'test-pizza.webp'), Buffer.from('fake-webp'))
      await writeFile(join(dir, 'medias', 'archive.bin'), Buffer.from('raw-bytes'))
      const readMedia = (name: string) => readLocalMedia(name, dir)

      const ok = await handleMedia('test-pizza.webp', { readMedia })
      expect(ok.status).toBe(200)
      expect(ok.headers.get('Content-Type')).toBe('image/webp')
      expect(ok.headers.get('Content-Disposition')).toBeNull()
      expect(ok.headers.get('Cache-Control')).toBe('public, max-age=31536000, immutable')
      expect(Buffer.from(await ok.arrayBuffer()).toString()).toBe('fake-webp')

      const unknown = await handleMedia('archive.bin', { readMedia })
      expect(unknown.status).toBe(200)
      expect(unknown.headers.get('Content-Type')).toBe('application/octet-stream')
      expect(unknown.headers.get('Content-Disposition')).toBe('attachment')
      expect(Buffer.from(await unknown.arrayBuffer()).toString()).toBe('raw-bytes')

      for (const bad of ['../secret.txt', '%2e%2e/secret.txt', 'sub/file.webp', '..\\secret.txt', 'missing.webp', '']) {
        const res = await handleMedia(bad, { readMedia })
        expect(res.status).toBe(404)
      }
    }
    finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it('/api/public/widget retire phoneHref et directions pendant une fermeture active', async () => {
    const db = await seededDb()
    const openRes = await handlePublicWidget(new Request('https://www.mich-pizza.fr/api/public/widget'), { getDb: async () => db, env: liveEnv })
    const openBody = await openRes.json() as Record<string, unknown>
    expect(openBody.phoneHref).toMatch(/^tel:\+33\d{9}$/)
    expect(String(openBody.directions)).toContain('google.com/maps')

    const today = isoDateInParis(new Date())
    await db.insert(schema.scheduleExceptions).values({
      kind: 'closed',
      startsOn: today,
      endsOn: today,
      note: 'Congés annuels',
    })

    const closedRes = await handlePublicWidget(new Request('https://www.mich-pizza.fr/api/public/widget'), { getDb: async () => db, env: liveEnv })
    const closedBody = await closedRes.json() as Record<string, unknown>
    expect(closedBody.label).toBe('FERMETURE EXCEPTIONNELLE')
    expect(closedBody).not.toHaveProperty('phoneHref')
    expect(closedBody).not.toHaveProperty('directions')
  })

  it('/api/public/site exclut ahead et /api/public/seo renvoie les données structurées', async () => {
    const db = await seededDb()
    const siteRes = await handlePublicSite({ getDb: async () => db })
    expect(siteRes.status).toBe(200)
    const siteBody = await siteRes.json() as Record<string, unknown>
    expect(siteBody).not.toHaveProperty('ahead')
    expect(siteBody).toHaveProperty('typicalWeek')

    const seoRes = await handlePublicSeo(new Request('https://www.mich-pizza.fr/api/public/seo?locale=fr'), { getDb: async () => db, env: liveEnv })
    expect(seoRes.status).toBe(200)
    const seoBody = await seoRes.json() as { restaurant: Record<string, unknown>, menu: Record<string, unknown> }
    expect(seoBody.restaurant['@graph']).toBeDefined()
    expect(seoBody.menu['@type']).toBe('Menu')

    const cityRes = await handlePublicSeo(new Request('https://www.mich-pizza.fr/api/public/seo?type=city&slug=pignan'), { getDb: async () => db, env: liveEnv })
    expect(cityRes.status).toBe(200)
    expect((await cityRes.json() as Record<string, unknown>).city).toBeDefined()

    const missingCity = await handlePublicSeo(new Request('https://www.mich-pizza.fr/api/public/seo?type=city&slug=inconnu'), { getDb: async () => db, env: liveEnv })
    expect(missingCity.status).toBe(404)
  })

  it('/api/public/subscribe gère honeypot, rate-limit, envoi e-mail et /api/public/unsubscribe', async () => {
    const db = await seededDb()
    const mail = testMail()
    const rateLimit = createRateLimit(2)

    const bot = await handlePublicSubscribe(new Request('https://www.mich-pizza.fr/api/public/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '2.2.2.2' },
      body: JSON.stringify({ email: 'bot@example.com', website: 'https://spam.test' }),
    }), { getDb: async () => db, env: liveEnv, mailer: mail.context.mailer, rateLimit })
    expect(bot.status).toBe(200)
    expect(mail.outbox).toHaveLength(0)

    const ok = await handlePublicSubscribe(new Request('https://www.mich-pizza.fr/api/public/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '2.2.2.2' },
      body: JSON.stringify({ email: 'client@example.com' }),
    }), { getDb: async () => db, env: liveEnv, mailer: mail.context.mailer, rateLimit })
    expect(ok.status).toBe(200)
    expect(await ok.json()).toEqual({ ok: true, status: 'subscribed' })
    const token = mail.received('client@example.com', '/api/public/unsubscribe\\?token=')

    const limited = await handlePublicSubscribe(new Request('https://www.mich-pizza.fr/api/public/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '2.2.2.2' },
      body: JSON.stringify({ email: 'autre@example.com' }),
    }), { getDb: async () => db, env: liveEnv, mailer: mail.context.mailer, rateLimit })
    expect(limited.status).toBe(429)

    const unsubOk = await handlePublicUnsubscribe(new Request(`https://www.mich-pizza.fr/api/public/unsubscribe?token=${token}`), { getDb: async () => db })
    expect(unsubOk.status).toBe(200)
    expect(await unsubOk.text()).toContain('Désinscription confirmée')

    const unsubMissing = await handlePublicUnsubscribe(new Request('https://www.mich-pizza.fr/api/public/unsubscribe?token=nope'), { getDb: async () => db })
    expect(unsubMissing.status).toBe(404)
  })

  it('/api/print/[modele] répond avec no-store et noindex, 404 si inconnu', async () => {
    const db = await seededDb()
    const ok = await handlePrintData(new Request('https://www.mich-pizza.fr/api/print/carte'), 'carte', { getDb: async () => db })
    expect(ok.status).toBe(200)
    expect(ok.headers.get('Cache-Control')).toBe('no-store')
    expect(ok.headers.get('X-Robots-Tag')).toBe('noindex')

    const bad = await handlePrintData(new Request('https://www.mich-pizza.fr/api/print/inconnu'), 'inconnu', { getDb: async () => db })
    expect(bad.status).toBe(404)
  })

  it('les APIs concours dormantes renvoient { contest: null } ou 404 avec no-store', async () => {
    const active = await handleContestActive({ env: liveEnv })
    expect(active.status).toBe(200)
    expect(active.headers.get('Cache-Control')).toBe('no-store')
    expect(await active.json()).toEqual({ contest: null })

    for (const res of [
      await handleContestBySlug('noel-2026', { env: liveEnv }),
      await handleContestParticipate(new Request('https://www.mich-pizza.fr/api/public/contests/noel-2026/participate', { method: 'POST' }), 'noel-2026', { env: liveEnv }),
      await handleContestConfirmPreview('tok', { env: liveEnv }),
      await handleContestConfirm('tok', { env: liveEnv }),
      await handleContestGain('ABCD-EFGH', { env: liveEnv }),
    ]) {
      expect(res.status).toBe(404)
      expect(res.headers.get('Cache-Control')).toBe('no-store')
    }
  })
})
