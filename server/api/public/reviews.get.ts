import { fetchGoogleReviews } from '../../services/reviews'

export default defineCachedEventHandler(async (event) => {
  const { googlePlaces } = useRuntimeConfig(event)
  return await fetchGoogleReviews(googlePlaces)
}, {
  maxAge: 60 * 60 * 24 * 10, // 10 jours, comme revalidate côté prod Next
  name: 'google-reviews',
})
