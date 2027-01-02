import { desc, eq, inArray, sql } from 'drizzle-orm'
import { CHANGESETS_LIMIT } from '../../shared/domain/constants'
import * as s from '../database/schema'
import type { Database } from '../utils/db'
import { type ChangeDiff, diffChanges, loadNames } from './changes'
import { type Actor, previewChangeset, undoOperations } from './operations'

export type ChangesetStatus = typeof s.changesets.$inferSelect['status']

/** Un changement tel qu'il figure dans une liste ; avant/après rempli pour les seuls changements publiés */
export interface ChangesetView {
  id: string
  title: string
  status: ChangesetStatus
  authorType: s.ActorType
  authorLabel: string | null
  createdAt: string
  decidedAt: string | null
  decidedBy: string | null
  changes: ChangeDiff[]
}

/** Relecture d'un brouillon : avant/après, raison d'une confirmation requise, blocage éventuel */
export interface DraftReview {
  changes: ChangeDiff[]
  needsConfirmation: string[]
  /** Pourquoi ce brouillon ne peut plus être publié (périmé, fiche disparue…) */
  blocked: string | null
}

const messageOf = (error: unknown) => error instanceof Error ? error.message : String(error)

/** Avant/après des changements publiés, relu dans l'historique */
async function publishedChanges(db: Database, ids: string[]) {
  const byChangeset = new Map<string, ChangeDiff[]>()
  if (!ids.length) return byChangeset
  const revisions = await db.select().from(s.revisions).where(inArray(s.revisions.changesetId, ids)).orderBy(sql`rowid`)
  const names = await loadNames(db)
  for (const id of ids) byChangeset.set(id, diffChanges(revisions.filter(r => r.changesetId === id), names))
  return byChangeset
}

/** Liste rapide : un brouillon n'est pas relu ici, voir `reviewDraft` */
export async function loadChangesets(db: Database, status: ChangesetStatus, limit = CHANGESETS_LIMIT): Promise<ChangesetView[]> {
  const rows = await db.select().from(s.changesets).where(eq(s.changesets.status, status))
    .orderBy(desc(status === 'draft' ? s.changesets.createdAt : s.changesets.decidedAt)).limit(limit)
  const published = await publishedChanges(db, status === 'published' ? rows.map(r => r.id) : [])
  return rows.map(({ operations: _o, base: _b, authorId: _a, error: _e, ...row }) => ({ ...row, changes: published.get(row.id) ?? [] }))
}

/** Relit un brouillon. L'aperçu répète les écritures dans une transaction : SQLite n'en admet qu'une à la fois */
export async function reviewDraft(db: Database, id: string, actor: Actor): Promise<DraftReview> {
  try {
    const { changes, needsConfirmation, stale } = await previewChangeset(db, id, actor)
    return { changes, needsConfirmation, blocked: stale }
  }
  catch (error) {
    return { changes: [], needsConfirmation: [], blocked: messageOf(error) }
  }
}

/** Dernier changement publié, et ce qui empêcherait de l'annuler */
export async function loadLastChange(db: Database): Promise<(ChangesetView & { blocked: string | null }) | null> {
  const [last] = await loadChangesets(db, 'published', 1)
  if (!last) return null
  const blocked = await undoOperations(db, last.id).then(() => null, messageOf)
  return { ...last, blocked }
}
