import type { GoogleReview, GoogleReviews } from '../../shared/types/reviews'

const CACHE_TTL_MS = 10 * 24 * 60 * 60 * 1000
const MIN_RATING = 4

/** Lit les avis bruts de la fiche ; échoue si Google ne répond pas. */
export type ReviewsReader = () => Promise<unknown>

export function googlePlacesReader({ apiKey, placeId }: { apiKey: string, placeId: string }): ReviewsReader {
  return async () => {
    if (!apiKey || !placeId) return []
    const data = await $fetch<{ result?: { reviews?: unknown } }>('https://maps.googleapis.com/maps/api/place/details/json', {
      query: { place_id: placeId, fields: 'reviews', key: apiKey, language: 'fr' },
      timeout: 4000,
      // La page d'accueil attend cette réponse : pas de second essai
      retry: 0,
    })
    return data?.result?.reviews
  }
}

/** Avis à afficher, du plus récent au plus ancien */
function selectReviews(raw: unknown): GoogleReview[] {
  if (!Array.isArray(raw)) return []
  return (raw as (Partial<GoogleReview> | null)[])
    .filter((r): r is GoogleReview => Boolean(r?.author_name && Number(r.rating) >= MIN_RATING && typeof r.text === 'string'))
    .sort((a, b) => (b.time ?? 0) - (a.time ?? 0))
}

/** Avis gardés 10 jours en mémoire. Une erreur ou une liste vide n'est jamais gardée. */
export function createGoogleReviews(read: ReviewsReader, now: () => number = Date.now) {
  let cached: { reviews: GoogleReview[], expiresAt: number } | undefined

  return async (): Promise<GoogleReviews> => {
    if (cached && now() < cached.expiresAt) return { reviews: cached.reviews, source: 'google' }
    try {
      const reviews = selectReviews(await read())
      if (reviews.length) {
        cached = { reviews, expiresAt: now() + CACHE_TTL_MS }
        return { reviews, source: 'google' }
      }
    }
    catch {
      // Sans le détail de l'erreur : il contient l'URL, donc la clé
      console.error('[avis] Google Places ne répond pas')
    }
    return { reviews: [], source: 'unavailable' }
  }
}

let siteReviews: ReturnType<typeof createGoogleReviews> | undefined

/** Avis de la fiche configurée, avec un cache par instance du serveur */
export function loadGoogleReviews(): Promise<GoogleReviews> {
  siteReviews ??= createGoogleReviews(googlePlacesReader(useRuntimeConfig().googlePlaces))
  return siteReviews()
}
