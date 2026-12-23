import { desc, eq, inArray, sql } from 'drizzle-orm'
import * as s from '../database/schema'
import type { Database } from '../utils/db'
import { type ChangeDiff, diffChanges, loadNames } from './changes'
import { type Actor, previewChangeset, undoOperations } from './operations'

export type ChangesetStatus = typeof s.changesets.$inferSelect['status']

/** Un changement prêt à relire : avant/après, raison d'une validation humaine, blocage éventuel */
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
  needsHuman: string[]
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

export async function loadChangesets(db: Database, status: ChangesetStatus, actor: Actor, limit = 30): Promise<ChangesetView[]> {
  const rows = await db.select().from(s.changesets).where(eq(s.changesets.status, status))
    .orderBy(desc(status === 'draft' ? s.changesets.createdAt : s.changesets.decidedAt)).limit(limit)
  const published = await publishedChanges(db, status === 'published' ? rows.map(r => r.id) : [])

  const views: ChangesetView[] = []
  for (const { operations: _o, base: _b, authorId: _a, error, ...row } of rows) {
    const view: ChangesetView = { ...row, changes: published.get(row.id) ?? [], needsHuman: [], blocked: null }
    if (status === 'draft') {
      // L'un après l'autre : chaque aperçu répète les écritures dans une transaction, SQLite n'en admet qu'une
      try {
        const { changes, needsHuman, stale } = await previewChangeset(db, row.id, actor)
        Object.assign(view, { changes, needsHuman, blocked: stale })
      }
      catch (e) {
        view.blocked = messageOf(e) || error
      }
    }
    views.push(view)
  }
  return views
}

/** Dernier changement publié, et ce qui empêcherait de l'annuler */
export async function loadLastChange(db: Database, actor: Actor): Promise<ChangesetView | null> {
  const [last] = await loadChangesets(db, 'published', actor, 1)
  if (!last) return null
  const blocked = await undoOperations(db, last.id).then(() => null, messageOf)
  return { ...last, blocked }
}
