/** Sans les données du site, la page est vide : en 503, le CDN garde la dernière bonne version et les robots repassent */
export default defineNuxtPlugin((nuxtApp) => {
  const event = useRequestEvent()
  nuxtApp.hook('app:rendered', () => {
    if (event && nuxtApp.payload._errors.site) setResponseStatus(event, 503)
  })
})
