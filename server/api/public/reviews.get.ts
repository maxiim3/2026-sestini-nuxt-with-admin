import type { GoogleReviews } from '../../../shared/types/reviews'
import { loadSettings } from '../../services/catalog'
import { loadGoogleReviews } from '../../services/reviews'

export default defineEventHandler(async (event): Promise<GoogleReviews> => {
  const { reviews: enabled } = (await loadSettings(await readyDb()))['site.features']
  const result: GoogleReviews = enabled ? await loadGoogleReviews() : { reviews: [], source: 'unavailable' }
  // Sans avis, la réponse reste peu de temps dans le cache du CDN : une panne ou un réglage changé s'efface vite
  setResponseHeader(event, 'Cache-Control', result.source === 'google'
    ? 'public, s-maxage=86400, stale-while-revalidate=604800'
    : 'public, s-maxage=60, stale-while-revalidate=60')
  return result
})
