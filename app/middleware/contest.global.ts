import { isContestFeatureEnabled, isContestRoutePath } from '~~/shared/domain/contest'

/** Renvoie une 404 propre sur les routes du jeu concours lorsque la feature est désactivée */
export default defineNuxtRouteMiddleware((to) => {
  const config = useRuntimeConfig()
  if (isContestFeatureEnabled(config.public.features?.contest)) return
  if (isContestRoutePath(to.path)) {
    return abortNavigation(createError({ statusCode: 404, statusMessage: 'Page introuvable', fatal: true }))
  }
})
