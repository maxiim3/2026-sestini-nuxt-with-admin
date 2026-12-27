import { loadGoogleReviews } from '../../services/reviews'

export default defineEventHandler(async (event) => {
  const result = await loadGoogleReviews()
  // Une panne ne reste qu'une minute dans le cache du CDN, comme la page d'accueil
  setResponseHeader(event, 'Cache-Control', result.source === 'google'
    ? 'public, s-maxage=86400, stale-while-revalidate=604800'
    : 'public, s-maxage=60')
  return result
})
