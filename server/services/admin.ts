import { and, asc, count, desc, eq, isNull, sql } from 'drizzle-orm'
import { ENTITY_NAMES, type EntityName } from '../../shared/schemas'
import * as s from '../database/schema'
import type { Database } from '../utils/db'
import { loadPizzas } from './catalog'

const LIST_TABLES = {
  location: s.locations,
  season: s.seasons,
  scheduleException: s.scheduleExceptions,
  ingredient: s.ingredients,
  pizza: s.pizzas,
  menu: s.menus,
  featured: s.featuredPizzas,
  supplement: s.supplements,
  drink: s.drinks,
  dessert: s.desserts,
  modalMessage: s.modalMessages,
} as const satisfies Record<EntityName, unknown>

export function isEntity(value: string): value is EntityName {
  return (ENTITY_NAMES as string[]).includes(value)
}

/** Liste brute d'une entité, archives comprises (champ archivedAt) */
export async function listEntity(db: Database, entity: EntityName) {
  const table = LIST_TABLES[entity]
  const rows = await db.select().from(table)
  return rows
}

export async function loadAdminMenus(db: Database) {
  const menus = await db.select().from(s.menus).orderBy(desc(s.menus.createdAt))
  const items = await db.select().from(s.menuItems).orderBy(asc(s.menuItems.position))
  return menus.map(m => ({ ...m, items: items.filter(i => i.menuId === m.id) }))
}

export async function loadAdminPizzas(db: Database) {
  return loadPizzas(db)
}

export async function loadSchedule(db: Database) {
  const [locations, seasons, slots, exceptions] = await Promise.all([
    db.select().from(s.locations).orderBy(asc(s.locations.city)),
    db.select().from(s.seasons).orderBy(desc(s.seasons.isDefault), asc(s.seasons.startsOn)),
    db.select().from(s.scheduleSlots).orderBy(asc(s.scheduleSlots.weekday)),
    db.select().from(s.scheduleExceptions).where(isNull(s.scheduleExceptions.archivedAt)).orderBy(desc(s.scheduleExceptions.startsOn)),
  ])
  return { locations, seasons: seasons.map(se => ({ ...se, slots: slots.filter(sl => sl.seasonId === se.id) })), exceptions }
}

export interface RevisionFilter { entity?: string, entityId?: string, changesetId?: string, limit?: number }

/** Révisions, les plus récentes d'abord ; les filtres fournis se cumulent */
export async function loadRevisions(db: Database, { entity, entityId, changesetId, limit = 100 }: RevisionFilter) {
  return db.select().from(s.revisions)
    .where(and(
      entity ? eq(s.revisions.entity, entity) : undefined,
      entityId ? eq(s.revisions.entityId, entityId) : undefined,
      changesetId ? eq(s.revisions.changesetId, changesetId) : undefined,
    ))
    // rowid départage les révisions d'une même transaction, créées à la même milliseconde
    .orderBy(desc(s.revisions.createdAt), sql`rowid desc`)
    .limit(limit)
}

/** Derniers changements publiés, avec leur nombre de révisions */
export async function loadRecentChanges(db: Database, limit = 8) {
  return db.select({
    changesetId: s.changesets.id,
    title: s.changesets.title,
    by: s.changesets.authorLabel,
    publishedBy: s.changesets.decidedBy,
    at: s.changesets.decidedAt,
    revisions: count(s.revisions.id),
  }).from(s.changesets)
    .leftJoin(s.revisions, eq(s.revisions.changesetId, s.changesets.id))
    .where(eq(s.changesets.status, 'published'))
    .groupBy(s.changesets.id)
    .orderBy(desc(s.changesets.decidedAt))
    .limit(limit)
}

export async function loadPendingDrafts(db: Database, limit = 20) {
  return db.select({
    changesetId: s.changesets.id,
    title: s.changesets.title,
    by: s.changesets.authorLabel,
    at: s.changesets.createdAt,
    error: s.changesets.error,
  }).from(s.changesets)
    .where(eq(s.changesets.status, 'draft'))
    .orderBy(desc(s.changesets.createdAt))
    .limit(limit)
}
