import { dangerouslyDeleteByTag, waitUntil } from '@vercel/functions'
import type { H3Event } from 'h3'
import { TRANSLATED_LOCALES } from '../../shared/domain/constants'
import { addDays, isoDateInParis, parseParisTimestamp } from '../../shared/domain/dates'

const TAG = 'site-public'
const FRESH_S = 60
/** Âge maximal d'une page servie pendant qu'une nouvelle se prépare */
const MAX_AGE_S = 3600
/** Marge avant minuit : une page commencée la veille peut finir après */
const RENDER_MARGIN_S = 10
const PURGE_RETRY_MS = 3000

const PAGES = new Set(['/', '/la-carte', '/nous-trouver', '/pignan', '/vic-la-gardiole', '/villeneuve-les-maguelone', '/faq', '/savoir-faire', '/montpellier-et-alentours', '/mentions-legales'])
const TRANSLATED_PAGE = new RegExp(`^/(?:${TRANSLATED_LOCALES.join('|')})(?:/[^/]+)?$`)

/** Page identique pour tous les visiteurs. Une page oubliée ici n'est pas gardée en cache, donc toujours à jour. */
export function isPublicPage(url: string): boolean {
  const path = url.replace(/\?.*$/, '').replace(/(.)\/$/, '$1')
  return PAGES.has(path) || TRANSLATED_PAGE.test(path)
}

/**
 * Cache du CDN Vercel, qui ne passe jamais minuit à Paris (ADR-0004).
 * En-tête à part : Chrome applique lui-même `stale-while-revalidate` s'il le lit dans `Cache-Control`.
 */
export function publicCacheHeaders(now = new Date()) {
  const midnight = parseParisTimestamp(addDays(isoDateInParis(now), 1))
  const left = Math.floor((midnight - now.getTime()) / 1000) - RENDER_MARGIN_S
  const fresh = Math.min(FRESH_S, left)
  return {
    'Cache-Control': 'public, max-age=0, must-revalidate',
    'Vercel-CDN-Cache-Control': left > 0
      ? `max-age=${fresh}, stale-while-revalidate=${Math.min(MAX_AGE_S, left) - fresh}, stale-if-error=${left - fresh}`
      : 'no-store',
    'Vercel-Cache-Tag': TAG,
  }
}

/** À appeler avant de lire les données : une durée calculée après minuit ne doit pas couvrir un contenu de la veille */
export function setPublicCache(event: H3Event) {
  // Cet en-tête fait rendre à Nuxt une page vide, à ne jamais servir aux autres visiteurs
  if (getRequestHeader(event, 'x-nuxt-no-ssr')) return setNoStore(event)
  setResponseHeaders(event, publicCacheHeaders())
}

export function setNoStore(event: H3Event) {
  setResponseHeaders(event, { 'Cache-Control': 'no-store', 'Vercel-CDN-Cache-Control': 'no-store' })
}

/** Vide le cache public après une publication, sans la retarder ni la faire échouer ; un second essai en cas d'échec. Sans effet hors de Vercel. */
export function purgePublicCache() {
  const purge = async () => dangerouslyDeleteByTag(TAG)
  waitUntil(purge()
    .catch(async () => {
      await new Promise(resolve => setTimeout(resolve, PURGE_RETRY_MS))
      await purge()
    })
    .catch(error => console.error('[cache] pages publiques non vidées', error)))
}
