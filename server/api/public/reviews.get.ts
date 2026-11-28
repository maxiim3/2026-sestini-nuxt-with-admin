import { fetchGoogleReviews, type GoogleReview } from '../../services/reviews'

const CACHE_TTL_MS = 1000 * 60 * 60 * 24 * 10 // 10 jours

let cached: { reviews: GoogleReview[], expiresAt: number } | null = null

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'public, s-maxage=86400, stale-while-revalidate=604800')

  const now = Date.now()
  if (cached && cached.expiresAt > now) {
    return { reviews: cached.reviews, source: 'google' as const }
  }

  const { googlePlaces } = useRuntimeConfig(event)
  const result = await fetchGoogleReviews(googlePlaces)
  if (result.source === 'google' && result.reviews.length) {
    cached = { reviews: result.reviews, expiresAt: now + CACHE_TTL_MS }
  }
  return result
})
