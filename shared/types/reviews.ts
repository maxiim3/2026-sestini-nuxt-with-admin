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

/** Réponse de /api/public/reviews */
export interface GoogleReviews {
  reviews: GoogleReview[]
  source: 'google' | 'unavailable'
}
