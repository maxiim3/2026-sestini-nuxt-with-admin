/** Une erreur (404 comprise) n'est jamais gardée en cache. `error` couvre les erreurs levées, `beforeResponse` les pages rendues en 503. */
export default defineNitroPlugin((nitro) => {
  nitro.hooks.hook('error', (_error, { event }) => {
    if (event && !event.handled) setNoStore(event)
  })
  nitro.hooks.hook('beforeResponse', (event) => {
    if (getResponseStatus(event) >= 400) setNoStore(event)
  })
})
