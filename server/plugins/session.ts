/** Une session ouverte ne survit pas au retrait de la personne : l'atelier la renvoie à la connexion */
export default defineNitroPlugin(() => {
  sessionHooks.hook('fetch', async (_session, event) => {
    await requireAdmin(event)
  })
})
