import { isContestFeatureEnabled } from '../../shared/domain/contest'

/** Indique si le module Grand Jeu est activé via runtimeConfig.public.features.contest */
export function isContestEnabled(): boolean {
  return isContestFeatureEnabled(useRuntimeConfig().public.features?.contest)
}

/** Renvoie une 404 propre sur les endpoints publics du jeu lorsque la feature est désactivée */
export function assertContestEnabled(): void {
  if (!isContestEnabled()) {
    throw createError({ statusCode: 404, statusMessage: 'Ce jeu n’est pas disponible.' })
  }
}
