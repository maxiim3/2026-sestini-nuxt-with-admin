import { loadPublicSnapshot } from '../../services/catalog'

export default defineEventHandler(async (event) => {
  const db = await readyDb()
  setResponseHeader(event, 'Cache-Control', 'public, max-age=0, s-maxage=60, stale-while-revalidate=600')
  const { ahead: _, ...site } = await loadPublicSnapshot(db)
  return site
})
