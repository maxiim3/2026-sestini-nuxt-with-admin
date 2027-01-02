import type { GoogleReview, GoogleReviews } from '../../shared/types/reviews'
import { readEnv } from '../utils/env'

const CACHE_TTL_MS = 10 * 24 * 60 * 60 * 1000
const RETRY_DELAY_MS = 5 * 60 * 1000
const MIN_RATING = 4
const PLACES_TIMEOUT_MS = 4000

/** Refus de Google, annoncé dans une réponse HTTP 200 */
class PlacesRefusal extends Error {}

/** Lit les avis bruts de la fiche ; échoue si Google ne répond pas. */
export type ReviewsReader = () => Promise<unknown>

export function googlePlacesReader({ apiKey, placeId }: { apiKey: string, placeId: string }): ReviewsReader {
  return async () => {
    if (!apiKey || !placeId) return []
    const url = new URL('https://maps.googleapis.com/maps/api/place/details/json')
    url.searchParams.set('place_id', placeId)
    url.searchParams.set('fields', 'reviews')
    url.searchParams.set('key', apiKey)
    url.searchParams.set('language', 'fr')
    // La page d'accueil attend cette réponse : attente courte et pas de second essai
    const response = await fetch(url, { signal: AbortSignal.timeout(PLACES_TIMEOUT_MS) })
    if (!response.ok) throw new PlacesRefusal(`HTTP_${response.status}`)
    const data = await response.json() as { status?: string, result?: { reviews?: unknown } }
    if (data?.status !== 'OK' && data?.status !== 'ZERO_RESULTS') throw new PlacesRefusal(String(data?.status))
    return data.result?.reviews
  }
}

/** Avis à afficher, du plus récent au plus ancien */
function selectReviews(raw: unknown): GoogleReview[] {
  if (!Array.isArray(raw)) return []
  return (raw as (Partial<GoogleReview> | null)[])
    .filter((r): r is GoogleReview => Boolean(r?.author_name && Number(r.rating) >= MIN_RATING && typeof r.text === 'string'))
    .sort((a, b) => (b.time ?? 0) - (a.time ?? 0))
}

/**
 * Avis gardés 10 jours en mémoire ; une liste vide n'est jamais gardée.
 * Après une panne, les anciens avis restent servis et Google n'est pas rappelé pendant 5 minutes.
 */
export function createGoogleReviews(read: ReviewsReader, now: () => number = Date.now) {
  let reviews: GoogleReview[] = []
  let nextReadAt = 0

  return async (): Promise<GoogleReviews> => {
    if (now() >= nextReadAt) {
      try {
        reviews = selectReviews(await read())
        nextReadAt = reviews.length ? now() + CACHE_TTL_MS : 0
      }
      catch (error) {
        nextReadAt = now() + RETRY_DELAY_MS
        // Jamais le détail d'une autre erreur : il contient l'URL, donc la clé
        console.error(error instanceof PlacesRefusal
          ? `[avis] Google Places refuse la demande : ${error.message}`
          : '[avis] Google Places ne répond pas')
      }
    }
    return { reviews, source: reviews.length ? 'google' : 'unavailable' }
  }
}

let siteReviews: ReturnType<typeof createGoogleReviews> | undefined

/** Avis de la fiche configurée, avec un cache par instance du serveur */
export function loadGoogleReviews(): Promise<GoogleReviews> {
  siteReviews ??= createGoogleReviews(googlePlacesReader(readEnv().googlePlaces))
  return siteReviews()
}
