import { loadPublicSnapshot } from '../../services/catalog'

export default defineEventHandler(async (event) => {
  const db = await readyDb()
  setPublicCache(event)
  const { ahead: _, ...site } = await loadPublicSnapshot(db)
  return site
})
