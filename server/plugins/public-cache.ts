/** Une erreur serveur n'est jamais gardée en cache. `error` couvre les erreurs levées, `beforeResponse` les pages rendues en 503. */
export default defineNitroPlugin((nitro) => {
  nitro.hooks.hook('error', (error, { event }) => {
    if (event && !event.handled && (!isError(error) || error.statusCode >= 500)) setNoStore(event)
  })
  nitro.hooks.hook('beforeResponse', (event) => {
    if (getResponseStatus(event) >= 500) setNoStore(event)
  })
})
