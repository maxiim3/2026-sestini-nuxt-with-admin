export default defineEventHandler(async (event) => {
  setPublicCache(event)
  const { ahead: _, ...site } = await readPublicSnapshot()
  return site
})
