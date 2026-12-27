export default defineEventHandler((event) => {
  if (isPublicPage(event.path)) setPublicCache(event)
})
