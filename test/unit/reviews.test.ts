import { describe, expect, it } from 'vitest'
import { fetchGoogleReviews, normalizeReviews } from '../../server/services/reviews'

describe('google reviews service', () => {
  it('filtre les avis 5 étoiles et trie du plus récent au plus ancien', () => {
    const list = normalizeReviews([
      { author_name: 'A', rating: 4, text: 'Bien', time: 200, author_url: '', relative_time_description: '', original_language: 'fr' },
      { author_name: 'B', rating: 5, text: 'Top', time: 100, author_url: '', relative_time_description: '', original_language: 'fr' },
      { author_name: 'C', rating: 5, text: 'Excellent', time: 300, author_url: '', relative_time_description: '', original_language: 'fr' },
    ])
    expect(list.map(r => r.author_name)).toEqual(['C', 'B'])
  })

  it('ne renvoie aucun avis fictif si la clé Google Places est absente', async () => {
    const res = await fetchGoogleReviews({})
    expect(res.source).toBe('unavailable')
    expect(res.reviews).toEqual([])
  })
})
