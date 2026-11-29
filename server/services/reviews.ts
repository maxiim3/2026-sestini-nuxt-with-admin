export interface GoogleReview {
  text: string
  author_url: string
  author_name: string
  relative_time_description: string
  time: number
  rating: number
  profile_photo_url?: string
  original_language: string
}

export function normalizeReviews(raw: unknown): GoogleReview[] {
  if (!Array.isArray(raw)) return []
  return (raw as Partial<GoogleReview>[])
    .filter((r): r is GoogleReview => Boolean(r && r.rating === 5 && r.author_name && typeof r.text === 'string'))
    .sort((a, b) => (b.time ?? 0) - (a.time ?? 0))
}

export async function fetchGoogleReviews(config: { apiKey?: string, placeId?: string }): Promise<{ reviews: GoogleReview[], source: 'google' | 'unavailable' }> {
  if (!config.apiKey || !config.placeId) {
    return { reviews: [], source: 'unavailable' }
  }
  try {
    const url = `https://maps.googleapis.com/maps/api/place/details/json?place_id=${encodeURIComponent(config.placeId)}&fields=reviews&key=${encodeURIComponent(config.apiKey)}&language=fr`
    const data = await $fetch<{ result?: { reviews?: GoogleReview[] } }>(url, { timeout: 4000 })
    const reviews = normalizeReviews(data?.result?.reviews)
    return reviews.length ? { reviews, source: 'google' } : { reviews: [], source: 'unavailable' }
  }
  catch {
    return { reviews: [], source: 'unavailable' }
  }
}
