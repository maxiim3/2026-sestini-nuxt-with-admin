import { isContestFeatureEnabled } from '../../shared/domain/contest'
import { readEnv } from './env'
import { createHttpError } from './http'

/** Indique si le module Grand Jeu est activé via `FEATURES_CONTEST` (repli `NUXT_PUBLIC_FEATURES_CONTEST`). */
export function isContestEnabled(value?: unknown): boolean {
  if (value !== undefined) return isContestFeatureEnabled(value)
  return readEnv().features.contest
}

/** Renvoie une 404 propre sur les endpoints publics du jeu lorsque la feature est désactivée. */
export function assertContestEnabled(value?: unknown): void {
  if (!isContestEnabled(value)) {
    throw createHttpError(404, 'Ce jeu n’est pas disponible.')
  }
}
