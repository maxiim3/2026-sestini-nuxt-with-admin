import { describe, expect, it } from 'vitest'
import { FALLBACK_REVIEWS, normalizeReviews } from '../../server/services/reviews'

describe('google reviews service', () => {
  it('filtre les avis 5 étoiles et trie du plus récent au plus ancien', () => {
    const list = normalizeReviews([
      { author_name: 'A', rating: 4, text: 'Bien', time: 200, author_url: '', relative_time_description: '', original_language: 'fr' },
      { author_name: 'B', rating: 5, text: 'Top', time: 100, author_url: '', relative_time_description: '', original_language: 'fr' },
      { author_name: 'C', rating: 5, text: 'Excellent', time: 300, author_url: '', relative_time_description: '', original_language: 'fr' },
    ])
    expect(list.map(r => r.author_name)).toEqual(['C', 'B'])
  })

  it('fournit des avis de secours valides à 5 étoiles', () => {
    expect(FALLBACK_REVIEWS.length).toBeGreaterThanOrEqual(3)
    expect(FALLBACK_REVIEWS.every(r => r.rating === 5)).toBe(true)
  })
})
