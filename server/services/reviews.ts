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

export const FALLBACK_REVIEWS: GoogleReview[] = [
  {
    author_name: 'Camille R.',
    author_url: 'https://www.google.com/maps/place/Sestini+Pizza/@43.5531297,3.7751427,12z',
    relative_time_description: 'il y a 2 semaines',
    rating: 5,
    text: 'Meilleures pizzas au feu de bois du secteur ! La pâte est ultra légère, digeste, et les ingrédients frais font toute la différence.',
    time: 1730000000,
    original_language: 'fr',
  },
  {
    author_name: 'Julien M.',
    author_url: 'https://www.google.com/maps/place/Sestini+Pizza/@43.5531297,3.7751427,12z',
    relative_time_description: 'il y a 1 mois',
    rating: 5,
    text: 'Accueil chaleureux à Pignan, cuisson parfaite au feu de bois et garnitures généreuses. La Tartufo est incroyable.',
    time: 1727000000,
    original_language: 'fr',
  },
  {
    author_name: 'Sophie L.',
    author_url: 'https://www.google.com/maps/place/Sestini+Pizza/@43.5531297,3.7751427,12z',
    relative_time_description: 'il y a 2 mois',
    rating: 5,
    text: 'On commande presque chaque vendredi soir. Pâte reposée longtemps, très goûteuse, et service ponctuel.',
    time: 1724000000,
    original_language: 'fr',
  },
]

export function normalizeReviews(raw: unknown): GoogleReview[] {
  if (!Array.isArray(raw)) return []
  return (raw as Partial<GoogleReview>[])
    .filter((r): r is GoogleReview => Boolean(r && r.rating === 5 && r.author_name && typeof r.text === 'string'))
    .sort((a, b) => (b.time ?? 0) - (a.time ?? 0))
}

export async function fetchGoogleReviews(config: { apiKey?: string, placeId?: string }): Promise<{ reviews: GoogleReview[], source: 'google' | 'fallback' }> {
  if (!config.apiKey || !config.placeId) {
    return { reviews: FALLBACK_REVIEWS, source: 'fallback' }
  }
  try {
    const url = `https://maps.googleapis.com/maps/api/place/details/json?place_id=${encodeURIComponent(config.placeId)}&fields=reviews&key=${encodeURIComponent(config.apiKey)}&language=fr`
    const data = await $fetch<{ result?: { reviews?: GoogleReview[] } }>(url, { timeout: 4000 })
    const reviews = normalizeReviews(data?.result?.reviews)
    return reviews.length ? { reviews, source: 'google' } : { reviews: FALLBACK_REVIEWS, source: 'fallback' }
  }
  catch {
    return { reviews: FALLBACK_REVIEWS, source: 'fallback' }
  }
}
