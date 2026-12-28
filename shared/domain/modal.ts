import type { ModalKind } from './constants'
import { parseParisTimestamp } from './dates'

export interface ModalCandidate {
  id: string
  kind: ModalKind
  enabled: boolean
  priority: number
  startsAt: string | null
  endsAt: string | null
  updatedAt: string
}

/** Position de l'instant `now` (ISO) dans la fenêtre d'un message : début inclus, fin exclue */
export function modalWindow({ startsAt, endsAt }: Pick<ModalCandidate, 'startsAt' | 'endsAt'>, now: string): 'scheduled' | 'active' | 'expired' {
  const at = parseParisTimestamp(now)
  // Comparaisons niées : une date illisible (NaN) n'affiche jamais le message
  if (endsAt && !(at < parseParisTimestamp(endsAt))) return 'expired'
  if (startsAt && !(at >= parseParisTimestamp(startsAt))) return 'scheduled'
  return 'active'
}

/**
 * Message de modale à afficher à l'instant `now` (ISO) :
 * actif, dans sa fenêtre de dates, le plus prioritaire, puis le plus récent.
 */
export function pickModalMessage<T extends ModalCandidate>(messages: T[], now: string): T | null {
  const active = messages.filter(m => m.enabled && modalWindow(m, now) === 'active')
  active.sort((a, b) => b.priority - a.priority || b.updatedAt.localeCompare(a.updatedAt))
  return active[0] ?? null
}
