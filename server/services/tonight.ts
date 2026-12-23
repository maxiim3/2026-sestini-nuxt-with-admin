import { and, eq } from 'drizzle-orm'
import { isoDateInParis } from '../../shared/domain/dates'
import { resolveDay, type ScheduleData, type ScheduleException, tonight, type TonightStatus } from '../../shared/domain/schedule'
import type { Operation } from '../../shared/schemas'
import * as s from '../database/schema'
import type { Database } from '../utils/db'
import { loadScheduleData } from './catalog'
import type { Tx } from './changes'
import { type Actor, commitOperations, OperationError, undoOperations } from './operations'

export const CLOSE_TITLE = 'Fermé ce soir'
export const REOPEN_TITLE = 'Réouvert ce soir'

export interface TonightControl {
  date: string
  status: TonightStatus
  city: string | null
  opensAt: string | null
  /** Fin de la fermeture en cours si elle dure plusieurs jours : rouvrir ne vaut alors que pour ce soir */
  closedUntil: string | null
  /** Ce que le bouton propose ; null quand il n'y a rien à fermer ni à rouvrir */
  action: 'close' | 'reopen' | null
}

const onlyOn = (date: string) => (e: ScheduleException) => e.startsOn === date && e.endsOn === date
const without = (data: ScheduleData, gone: ScheduleException[]): ScheduleData => ({ ...data, exceptions: data.exceptions.filter(e => !gone.includes(e)) })
const archive = (e: ScheduleException): Operation => ({ op: 'archive', entity: 'scheduleException', id: e.id })

function closeOperations(data: ScheduleData, date: string): Operation[] {
  // Un autre réglage du même jour (lieu ponctuel…) l'emporterait à égalité de dates : il est mis de côté
  const sameDay = data.exceptions.filter(onlyOn(date))
  const ops = sameDay.map(archive)
  if (resolveDay(without(data, sameDay), date).open) {
    ops.push({ op: 'create', entity: 'scheduleException', data: { kind: 'closed', startsOn: date, endsOn: date } })
  }
  return ops
}

/** Opérations pour rouvrir ce soir, ou null si aucun service n'est prévu ce jour-là */
async function reopenOperations(tx: Tx | Database, data: ScheduleData, date: string): Promise<Operation[] | null> {
  const closures = data.exceptions.filter(e => e.kind === 'closed' && onlyOn(date)(e))
  // Fermé avec le bouton : on annule ce geste, ce qui rétablit aussi le lieu ponctuel mis de côté
  for (const closure of closures) {
    const [made] = await tx.select({ id: s.changesets.id }).from(s.revisions).innerJoin(s.changesets, eq(s.changesets.id, s.revisions.changesetId))
      .where(and(eq(s.revisions.entityId, closure.id), eq(s.revisions.action, 'create'), eq(s.changesets.title, CLOSE_TITLE)))
    if (!made) continue
    try {
      return (await undoOperations(tx, made.id)).operations
    }
    catch (error) {
      // Fermeture retouchée depuis : on se contente de la retirer
      if (!(error instanceof OperationError)) throw error
    }
  }
  const ops = closures.map(archive)
  if (resolveDay(without(data, closures), date).open) return ops
  // Congés de plusieurs jours : ils continuent, ce soir fait exception
  const usual = resolveDay({ ...data, exceptions: [] }, date)
  if (!usual.open || !usual.location) return null
  return [...ops, { op: 'create', entity: 'scheduleException', data: { kind: 'extra', startsOn: date, endsOn: date, locationId: usual.location.id, opensAt: usual.opensAt } }]
}

export async function loadTonightControl(db: Database, now = new Date()): Promise<TonightControl> {
  const data = await loadScheduleData(db)
  const { today, status } = tonight(data, now)
  const closure = today.exception?.kind === 'closed' ? today.exception : null
  const action = today.open
    ? status === 'closed-now' ? null : 'close'
    : closure && await reopenOperations(db, data, today.date) ? 'reopen' : null
  return {
    date: today.date,
    status,
    city: today.location?.city ?? null,
    opensAt: today.opensAt,
    closedUntil: closure && closure.endsOn > today.date ? closure.endsOn : null,
    action,
  }
}

/** Ferme ou rouvre ce soir. `date` est celle affichée à l'écran : après minuit, on refuse plutôt que de fermer le lendemain. */
export async function setTonight(db: Database, action: 'close' | 'reopen', date: string, actor: Actor, now = new Date()) {
  if (date !== isoDateInParis(now)) throw new OperationError('la date a changé depuis l\'affichage de la page. Rechargez-la avant de recommencer.')
  return commitOperations(db, action === 'close' ? CLOSE_TITLE : REOPEN_TITLE, async (tx) => {
    const data = await loadScheduleData(tx as unknown as Database)
    const { today } = tonight(data, now)
    if (action === 'close') {
      if (!today.open) throw new OperationError('le camion est déjà fermé ce soir')
      return closeOperations(data, date)
    }
    if (today.open) throw new OperationError('le camion est déjà ouvert ce soir')
    const ops = await reopenOperations(tx, data, date)
    if (!ops) throw new OperationError('aucun service n\'est prévu ce soir : ajoutez une ouverture dans Lieux & horaires')
    return ops
  }, actor)
}
