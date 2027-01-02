import { TRANSLATED_LOCALES } from '../../shared/domain/constants'
import { isContestRoutePath } from '../../shared/domain/contest'
import { NOINDEX_ROBOTS_HEADER } from '../../shared/domain/indexation'
import { type AppEnv, readEnv } from './env'

export const SECURITY_HEADERS: Readonly<Record<string, string>> = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'SAMEORIGIN',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
}

export const FRENCH_ONLY_PAGES = [
  '/pignan',
  '/vic-la-gardiole',
  '/villeneuve-les-maguelone',
  '/faq',
  '/savoir-faire',
  '/montpellier-et-alentours',
] as const

const LEGACY_REDIRECTS = new Map<string, string>([
  ['/home', '/'],
  ['/accueil', '/'],
  ...TRANSLATED_LOCALES.flatMap(locale =>
    FRENCH_ONLY_PAGES.map(path => [`/${locale}${path}`, path] as const),
  ),
])

const NO_STORE_PREFIXES = [
  '/mcp',
  '/print',
  '/api/agent',
  '/api/admin',
  '/api/auth',
  '/api/print',
  '/api/public/contests',
  '/atelier',
  '/jeu',
  '/confirmer',
  '/gain',
  '/reglement-jeu',
] as const

const IMMUTABLE_ASSET_PREFIXES = ['/images/', '/icons/', '/brand/'] as const
export const IMMUTABLE_CACHE_CONTROL = 'public, max-age=31536000, immutable'

function matchesPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`)
}

/** Calcule une redirection 301 historique en conservant la query string. */
export function resolveLegacyRedirect(url: URL): string | null {
  const target = LEGACY_REDIRECTS.get(url.pathname)
  if (!target) return null
  return `${target}${url.search}`
}

/** Applique les en-têtes de sécurité, d'indexation et de cache selon le chemin. */
export function applyResponseHeaders(pathname: string, headers: Headers, env: AppEnv = readEnv()): void {
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    headers.set(name, value)
  }

  if (!env.siteLive) {
    headers.set('X-Robots-Tag', NOINDEX_ROBOTS_HEADER)
  }

  if (NO_STORE_PREFIXES.some(prefix => matchesPrefix(pathname, prefix)) || isContestRoutePath(pathname)) {
    headers.set('Cache-Control', 'no-store')
    return
  }

  if (IMMUTABLE_ASSET_PREFIXES.some(prefix => pathname.startsWith(prefix)) && !headers.has('Cache-Control')) {
    headers.set('Cache-Control', IMMUTABLE_CACHE_CONTROL)
  }
}

function finalizeResponse(pathname: string, response: Response, env: AppEnv): Response {
  const headers = new Headers(response.headers)
  applyResponseHeaders(pathname, headers, env)
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  })
}

/** Middleware Web Standard réutilisé par `src/middleware.ts` et testé directement en Vitest. */
export async function guardRequest(
  request: Request,
  next: () => Promise<Response>,
  env: AppEnv = readEnv(),
): Promise<Response> {
  const url = new URL(request.url)

  const redirectTarget = resolveLegacyRedirect(url)
  if (redirectTarget) {
    const location = new URL(redirectTarget, url.origin).toString()
    return finalizeResponse(url.pathname, new Response(null, { status: 301, headers: { Location: location } }), env)
  }

  if (!env.features.contest && isContestRoutePath(url.pathname)) {
    const headers = new Headers({
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
    })
    return finalizeResponse(url.pathname, new Response('Page introuvable.', { status: 404, headers }), env)
  }

  return finalizeResponse(url.pathname, await next(), env)
}
