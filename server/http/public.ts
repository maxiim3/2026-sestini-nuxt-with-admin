import { DEFAULT_BRAND } from '../../shared/domain/brand'
import { getCityPageBySlug, getCityPages } from '../../shared/domain/city'
import { DEFAULT_LOCALE, LANGUAGE_TAGS, LOCALES, TRANSLATED_LOCALES } from '../../shared/domain/constants'
import { NOINDEX_ROBOTS_HEADER, resolveSiteIndexation } from '../../shared/domain/indexation'
import { isPrintModel, modelParams } from '../../shared/domain/print'
import type { GoogleReviews } from '../../shared/types/reviews'
import { loadPublicSnapshot, loadSettings } from '../services/catalog'
import {
  confirmContestParticipation,
  getActiveContest,
  getPublicContestBySlug,
  getPublicGainByCode,
  participateInContest,
  participateSchema,
  previewContestConfirmation,
} from '../services/contests'
import { loadPrintData } from '../services/print'
import { loadGoogleReviews } from '../services/reviews'
import { cityPageJsonLd, menuJsonLd, restaurantJsonLd } from '../services/seo'
import { PAGE_PATHS } from '../services/seo-text'
import { joinNewsletter, subscribeSchema, unsubscribeByToken } from '../services/subscribers'
import type { Database } from '../utils/db'
import { readyDb } from '../utils/db-ready'
import { type AppEnv, readEnv } from '../utils/env'
import { HttpError, jsonResponse } from '../utils/http'
import { buildLlmsResponse } from '../utils/llms'
import { escapeHtml, type Mailer, publicMailContext } from '../utils/mailer'
import { assertRequestRateLimit, createRateLimit, readPublicJsonForm } from '../utils/public-form'
import { IMMUTABLE_CACHE_CONTROL } from '../utils/site-guard'
import { readLocalMedia } from '../utils/storage'

const MEDIA_TYPES: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  avif: 'image/avif',
  gif: 'image/gif',
}

const FRENCH_EDITORIAL_PATHS = ['/montpellier-et-alentours', '/savoir-faire', '/faq'] as const

const subscribeLimit = createRateLimit(5)
const contestLimit = createRateLimit(10)

const CONTEST_ERROR_STATUS = {
  not_found: 404,
  not_open: 409,
  invalid: 400,
  plus_alias: 400,
  disposable: 400,
  mail_failed: 502,
} as const

const CONTEST_MESSAGES = {
  created: 'Un e-mail de confirmation vient de vous être envoyé. Cliquez sur le lien reçu pour valider votre participation.',
  resent: 'Un nouvel e-mail de confirmation vient de vous être envoyé. Vérifiez votre boîte de réception (et vos courriers indésirables).',
  cooldown: 'Un e-mail de confirmation vient déjà de vous être envoyé. Vérifiez votre boîte de réception (et vos courriers indésirables) avant de réessayer dans quelques minutes.',
} as const

function errorResponse(error: unknown, headers?: HeadersInit): Response {
  if (error instanceof HttpError) {
    return jsonResponse({ error: error.statusMessage, ...(error.data ? { data: error.data } : {}) }, { status: error.statusCode, headers })
  }
  throw error
}

function xmlEscape(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

export function queryToRecord(params: URLSearchParams): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [key, value] of params.entries()) out[key] = value
  return out
}

function unsubscribeHtmlPage(title: string, message: string): string {
  return `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${escapeHtml(title)} — ${escapeHtml(DEFAULT_BRAND.name)}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #faf5ec; color: #14110f; margin: 0; padding: 2rem 1rem; display: grid; place-items: center; min-height: 100dvh; }
    main { max-width: 30rem; background: #fff; border: 1px solid #e6dccb; border-radius: 1rem; padding: 2rem; text-align: center; }
    h1 { font-size: 1.35rem; margin: 0 0 0.75rem; }
    p { line-height: 1.6; color: #4d453d; margin: 0 0 1.5rem; }
    a { display: inline-block; background: #c84323; color: #fff; text-decoration: none; font-weight: 600; padding: 0.7rem 1.25rem; border-radius: 999px; }
  </style>
</head>
<body>
  <main>
    <h1>${escapeHtml(title)}</h1>
    <p>${escapeHtml(message)}</p>
    <a href="/">Retour au site</a>
  </main>
</body>
</html>`
}

function contestDisabledResponse(): Response {
  return jsonResponse({ error: 'Ce jeu n’est pas disponible.' }, { status: 404, headers: { 'Cache-Control': 'no-store' } })
}

export function handleRobotsTxt(env: AppEnv = readEnv()): Response {
  const indexation = resolveSiteIndexation({ MICH_SITE_LIVE: env.siteLive ? 'true' : 'false' })
  if (!indexation.indexable) {
    return new Response('User-agent: *\nDisallow: /\n', {
      status: 200,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Robots-Tag': NOINDEX_ROBOTS_HEADER,
      },
    })
  }

  const lines: string[] = []
  for (const group of indexation.robotsGroups) {
    const agents = Array.isArray(group.userAgent) ? group.userAgent : [group.userAgent]
    for (const agent of agents) lines.push(`User-agent: ${agent}`)
    for (const allowed of group.allow ?? []) lines.push(`Allow: ${allowed}`)
    for (const disallowed of group.disallow) lines.push(`Disallow: ${disallowed}`)
    lines.push('')
  }
  lines.push(`Sitemap: ${env.siteUrl}/sitemap.xml`)
  return new Response(`${lines.join('\n')}\n`, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=0, s-maxage=600',
    },
  })
}

export async function handleSitemapXml(
  request: Request,
  { getDb = readyDb, env = readEnv() }: { getDb?: () => Promise<Database>, env?: AppEnv } = {},
): Promise<Response> {
  if (!env.siteLive) {
    return new Response('Not Found', {
      status: 404,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Robots-Tag': NOINDEX_ROBOTS_HEADER,
      },
    })
  }

  const siteUrl = env.siteUrl || new URL(request.url).origin
  const snap = await loadPublicSnapshot(await getDb())
  const urlEntries: string[] = []

  for (const key of ['home', 'menu', 'findUs'] as const) {
    const alternates = [
      ...LOCALES.map(locale => `    <xhtml:link rel="alternate" hreflang="${LANGUAGE_TAGS[locale]}" href="${xmlEscape(`${siteUrl}${PAGE_PATHS[locale][key]}`)}" />`),
      `    <xhtml:link rel="alternate" hreflang="x-default" href="${xmlEscape(`${siteUrl}${PAGE_PATHS[DEFAULT_LOCALE][key]}`)}" />`,
    ]
    for (const locale of LOCALES) {
      urlEntries.push([
        '  <url>',
        `    <loc>${xmlEscape(`${siteUrl}${PAGE_PATHS[locale][key]}`)}</loc>`,
        ...alternates,
        '  </url>',
      ].join('\n'))
    }
  }

  const frenchOnlyPaths = new Set<string>([
    ...getCityPages(snap).filter(page => page.days.length > 0).map(page => `/${page.slug}`),
    ...FRENCH_EDITORIAL_PATHS,
  ])
  for (const path of frenchOnlyPaths) {
    const href = xmlEscape(`${siteUrl}${path}`)
    urlEntries.push([
      '  <url>',
      `    <loc>${href}</loc>`,
      `    <xhtml:link rel="alternate" hreflang="fr-FR" href="${href}" />`,
      `    <xhtml:link rel="alternate" hreflang="x-default" href="${href}" />`,
      '  </url>',
    ].join('\n'))
  }

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...urlEntries,
    '</urlset>',
  ].join('\n')

  return new Response(`${xml}\n`, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=0, s-maxage=600',
    },
  })
}

export async function handleLlmsTxt(
  request: Request,
  localeParam?: string,
  { getDb = readyDb, env = readEnv() }: { getDb?: () => Promise<Database>, env?: AppEnv } = {},
): Promise<Response> {
  const locale = localeParam === undefined
    ? DEFAULT_LOCALE
    : TRANSLATED_LOCALES.find(l => l === localeParam)
  if (!locale) {
    return new Response('Page introuvable', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
  }
  return buildLlmsResponse(locale, new URL(request.url).origin, { getDb, env })
}

export async function handleAppeler(
  { getDb = readyDb }: { getDb?: () => Promise<Database> } = {},
): Promise<Response> {
  const { phoneE164 } = await loadSettings(await getDb())
  return new Response(null, {
    status: 302,
    headers: { Location: `tel:${phoneE164}` },
  })
}

export async function handleMedia(
  rawPath: string | undefined,
  { readMedia = readLocalMedia }: { readMedia?: (name: string) => Promise<Buffer | null> } = {},
): Promise<Response> {
  if (!rawPath) return new Response('Not Found', { status: 404 })
  let decoded: string
  try {
    decoded = decodeURIComponent(rawPath)
  }
  catch {
    return new Response('Not Found', { status: 404 })
  }
  if (decoded.includes('/') || decoded.includes('\\') || decoded.includes('\0') || decoded.includes('..')) {
    return new Response('Not Found', { status: 404 })
  }
  const data = await readMedia(decoded)
  if (!data) return new Response('Not Found', { status: 404 })
  const ext = decoded.split('.').pop()?.toLowerCase() ?? ''
  const contentType = MEDIA_TYPES[ext] ?? 'application/octet-stream'
  const headers: Record<string, string> = {
    'Content-Type': contentType,
    'Cache-Control': IMMUTABLE_CACHE_CONTROL,
  }
  if (contentType === 'application/octet-stream') {
    headers['Content-Disposition'] = 'attachment'
  }
  return new Response(new Uint8Array(data), { status: 200, headers })
}

export async function handlePublicSite(
  { getDb = readyDb }: { getDb?: () => Promise<Database> } = {},
): Promise<Response> {
  const { ahead: _, ...site } = await loadPublicSnapshot(await getDb())
  return jsonResponse(site, {
    headers: { 'Cache-Control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=600' },
  })
}

export async function handlePublicSeo(
  request: Request,
  { getDb = readyDb, env = readEnv() }: { getDb?: () => Promise<Database>, env?: AppEnv } = {},
): Promise<Response> {
  const url = new URL(request.url)
  const snap = await loadPublicSnapshot(await getDb())
  const siteUrl = env.siteUrl || url.origin
  const headers = { 'Cache-Control': 'public, max-age=0, s-maxage=300' }

  const type = url.searchParams.get('type')
  const slug = url.searchParams.get('slug')
  const locale = url.searchParams.get('locale')

  if (type === 'city' && slug) {
    const page = getCityPageBySlug(slug, snap)
    if (!page) return jsonResponse({ error: 'Commune introuvable' }, { status: 404, headers })
    return jsonResponse({ city: cityPageJsonLd(page, snap, siteUrl) }, { headers })
  }

  return jsonResponse({
    restaurant: restaurantJsonLd(snap, siteUrl),
    menu: menuJsonLd(snap, siteUrl, LOCALES.find(l => l === locale) ?? DEFAULT_LOCALE),
  }, { headers })
}

export async function handlePublicReviews(
  { getDb = readyDb, loadReviews = loadGoogleReviews }: { getDb?: () => Promise<Database>, loadReviews?: () => Promise<GoogleReviews> } = {},
): Promise<Response> {
  const { reviews: enabled } = (await loadSettings(await getDb()))['site.features']
  const result: GoogleReviews = enabled ? await loadReviews() : { reviews: [], source: 'unavailable' }
  return jsonResponse(result, {
    headers: {
      'Cache-Control': result.source === 'google'
        ? 'public, s-maxage=86400, stale-while-revalidate=604800'
        : 'public, s-maxage=60, stale-while-revalidate=60',
    },
  })
}

export async function handlePublicWidget(
  request: Request,
  { getDb = readyDb, env = readEnv() }: { getDb?: () => Promise<Database>, env?: AppEnv } = {},
): Promise<Response> {
  const snap = await loadPublicSnapshot(await getDb())
  const next = snap.nextOpening
  const closure = snap.closure
  const siteUrl = env.siteUrl || new URL(request.url).origin
  const headers = { 'Cache-Control': 'public, max-age=0, s-maxage=300' }

  if (closure) {
    const reopening = next ? `Réouverture ${next.label.toLowerCase()} dès ${next.openingLabel} à ${next.city}` : null
    const detail = [closure.note, reopening].filter(Boolean).join(' · ') || 'À très vite !'
    return jsonResponse({
      label: 'FERMETURE EXCEPTIONNELLE',
      title: closure.title,
      detail,
    }, { headers })
  }

  return jsonResponse({
    label: next?.isTonight ? 'CE SOIR' : 'PROCHAINE OUVERTURE',
    title: next?.city ?? 'Fermé',
    detail: next ? `${next.location.name} · dès ${next.openingLabel}` : 'À très vite !',
    phoneHref: `tel:${snap.settings.phoneE164}`,
    directions: next
      ? `https://www.google.com/maps/dir/?api=1&destination=${next.location.lat},${next.location.lng}`
      : `${siteUrl}/nous-trouver`,
  }, { headers })
}

export async function handlePublicSubscribe(
  request: Request,
  {
    getDb = readyDb,
    env = readEnv(),
    mailer,
    clientIp,
    rateLimit = subscribeLimit,
  }: {
    getDb?: () => Promise<Database>
    env?: AppEnv
    mailer?: Mailer
    clientIp?: string
    rateLimit?: ReturnType<typeof createRateLimit>
  } = {},
): Promise<Response> {
  try {
    assertRequestRateLimit(request, rateLimit, clientIp)
    const input = await readPublicJsonForm(request, subscribeSchema)
    if (!input) return jsonResponse({ ok: true, status: 'subscribed' })
    const status = await joinNewsletter(await getDb(), input, publicMailContext(request, env, mailer))
    return jsonResponse({ ok: true, status })
  }
  catch (error) {
    return errorResponse(error)
  }
}

export async function handlePublicUnsubscribe(
  request: Request,
  { getDb = readyDb }: { getDb?: () => Promise<Database> } = {},
): Promise<Response> {
  const token = new URL(request.url).searchParams.get('token') ?? ''
  const ok = await unsubscribeByToken(await getDb(), token)
  const headers = {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Robots-Tag': 'noindex',
  }
  if (!ok) {
    return new Response(
      unsubscribeHtmlPage('Lien expiré ou introuvable', 'Ce lien de désinscription n\'est plus valide ou a déjà été utilisé.'),
      { status: 404, headers },
    )
  }
  return new Response(
    unsubscribeHtmlPage('Désinscription confirmée', 'Votre adresse e-mail a bien été retirée de notre liste de diffusion.'),
    { status: 200, headers },
  )
}

export async function handlePrintData(
  request: Request,
  model: string | undefined,
  { getDb = readyDb }: { getDb?: () => Promise<Database> } = {},
): Promise<Response> {
  const headers = {
    'Cache-Control': 'no-store',
    'X-Robots-Tag': 'noindex',
  }
  if (!isPrintModel(model)) {
    return jsonResponse({ error: 'Modèle d\'impression inconnu' }, { status: 404, headers })
  }
  const params = modelParams(model, queryToRecord(new URL(request.url).searchParams))
  return jsonResponse(await loadPrintData(await getDb(), model, params), { headers })
}

export async function handleContestActive(
  { getDb = readyDb, env = readEnv() }: { getDb?: () => Promise<Database>, env?: AppEnv } = {},
): Promise<Response> {
  const headers = { 'Cache-Control': 'no-store' }
  if (!env.features.contest) return jsonResponse({ contest: null }, { headers })
  const contest = await getActiveContest(await getDb())
  return jsonResponse({ contest }, { headers })
}

export async function handleContestBySlug(
  slug: string | undefined,
  { getDb = readyDb, env = readEnv() }: { getDb?: () => Promise<Database>, env?: AppEnv } = {},
): Promise<Response> {
  if (!env.features.contest) return contestDisabledResponse()
  const headers = { 'Cache-Control': 'no-store' }
  if (!slug) return jsonResponse({ error: 'Jeu introuvable' }, { status: 400, headers })
  const contest = await getPublicContestBySlug(await getDb(), slug)
  if (!contest) return jsonResponse({ error: 'Ce jeu n’existe pas ou n’est pas disponible.' }, { status: 404, headers })
  return jsonResponse(contest, { headers })
}

export async function handleContestParticipate(
  request: Request,
  slug: string | undefined,
  {
    getDb = readyDb,
    env = readEnv(),
    mailer,
    clientIp,
    rateLimit = contestLimit,
  }: {
    getDb?: () => Promise<Database>
    env?: AppEnv
    mailer?: Mailer
    clientIp?: string
    rateLimit?: ReturnType<typeof createRateLimit>
  } = {},
): Promise<Response> {
  if (!env.features.contest) return contestDisabledResponse()
  const headers = { 'Cache-Control': 'no-store' }
  try {
    assertRequestRateLimit(request, rateLimit, clientIp)
    if (!slug) return jsonResponse({ error: 'Jeu introuvable.' }, { status: 400, headers })
    const input = await readPublicJsonForm(request, participateSchema)
    if (!input) {
      return jsonResponse({
        ok: true,
        status: 'pending_confirmation',
        message: 'Un e-mail de confirmation vient de vous être envoyé.',
      }, { headers })
    }
    const result = await participateInContest(await getDb(), slug, input, publicMailContext(request, env, mailer))
    if (!result.ok) {
      return jsonResponse({ error: result.message }, { status: CONTEST_ERROR_STATUS[result.code], headers })
    }
    if (result.status === 'already_confirmed') {
      return jsonResponse({
        ok: true,
        status: result.status,
        message: 'Votre participation est déjà confirmée pour ce jeu.',
      }, { headers })
    }
    return jsonResponse({
      ok: true,
      status: 'pending_confirmation',
      message: CONTEST_MESSAGES[result.status],
    }, { headers })
  }
  catch (error) {
    return errorResponse(error, headers)
  }
}

export async function handleContestConfirmPreview(
  token: string | undefined,
  { getDb = readyDb, env = readEnv() }: { getDb?: () => Promise<Database>, env?: AppEnv } = {},
): Promise<Response> {
  if (!env.features.contest) return contestDisabledResponse()
  const headers = { 'Cache-Control': 'no-store' }
  if (!token) return jsonResponse({ error: 'Lien de confirmation manquant.' }, { status: 400, headers })
  const result = await previewContestConfirmation(await getDb(), token)
  if (result.status === 'invalid') {
    return jsonResponse({ error: 'Lien de confirmation invalide ou expiré.' }, { status: 404, headers })
  }
  return jsonResponse(result, { headers })
}

export async function handleContestConfirm(
  token: string | undefined,
  { getDb = readyDb, env = readEnv() }: { getDb?: () => Promise<Database>, env?: AppEnv } = {},
): Promise<Response> {
  if (!env.features.contest) return contestDisabledResponse()
  const headers = { 'Cache-Control': 'no-store' }
  if (!token) return jsonResponse({ error: 'Lien de confirmation manquant.' }, { status: 400, headers })
  const result = await confirmContestParticipation(await getDb(), token)
  if (result.status === 'invalid') {
    return jsonResponse({ error: 'Lien de confirmation invalide ou expiré.' }, { status: 404, headers })
  }
  return jsonResponse(result, { headers })
}

export async function handleContestGain(
  code: string | undefined,
  { getDb = readyDb, env = readEnv() }: { getDb?: () => Promise<Database>, env?: AppEnv } = {},
): Promise<Response> {
  if (!env.features.contest) return contestDisabledResponse()
  const headers = { 'Cache-Control': 'no-store' }
  if (!code) return jsonResponse({ error: 'Code de gain manquant.' }, { status: 400, headers })
  const gain = await getPublicGainByCode(await getDb(), code)
  if (!gain) return jsonResponse({ error: 'Code de gain introuvable.' }, { status: 404, headers })
  return jsonResponse(gain, { headers })
}
