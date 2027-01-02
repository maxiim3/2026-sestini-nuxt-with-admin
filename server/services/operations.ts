/* eslint-disable @typescript-eslint/no-explicit-any -- accès générique aux tables Drizzle par nom d'entité */
import { and, asc, eq, inArray, isNull, ne, or, sql } from 'drizzle-orm'
import type { SQLiteTable } from 'drizzle-orm/sqlite-core'
import { ZodError } from 'zod'
import { ENTITY_SCHEMAS, type EntityName, type Operation, operationSchema } from '../../shared/schemas'
import { nextSetting } from '../../shared/domain/settings'
import { slugify } from '../../shared/domain/text'
import type { Weekday } from '../../shared/domain/constants'
import * as s from '../database/schema'
import type { Database } from '../utils/db'
import { humanReasons, loadAllergens } from './approval'
import { baseOf, type Change, type ChangeDiff, diffChanges, loadNames, staleKeys, type Tx } from './changes'

export interface Actor {
  type: s.ActorType
  id: string | null
  label: string
  /** Rôle de l'acteur qui écrit */
  role?: 'owner' | 'editor'
}

const isAgentActor = (actor: Actor) => actor.type === 'mcp' || actor.type === 'token'

type Row = Record<string, unknown> & { id: string }

/** Table et capacités de chaque entité générique */
const TABLES: Record<EntityName, { table: SQLiteTable & { id: any }, hasSlug: boolean, archivable: boolean }> = {
  location: { table: s.locations, hasSlug: true, archivable: true },
  season: { table: s.seasons, hasSlug: true, archivable: true },
  scheduleException: { table: s.scheduleExceptions, hasSlug: false, archivable: true },
  ingredient: { table: s.ingredients, hasSlug: true, archivable: true },
  pizza: { table: s.pizzas, hasSlug: true, archivable: true },
  menu: { table: s.menus, hasSlug: true, archivable: false },
  featured: { table: s.featuredPizzas, hasSlug: false, archivable: true },
  supplement: { table: s.supplements, hasSlug: false, archivable: true },
  drink: { table: s.drinks, hasSlug: false, archivable: true },
  dessert: { table: s.desserts, hasSlug: false, archivable: true },
  modalMessage: { table: s.modalMessages, hasSlug: false, archivable: true },
}

export class OperationError extends Error {
  constructor(message: string, public readonly index?: number) {
    super(index === undefined ? message : `Opération ${index + 1} : ${message}`)
  }
}

/** Changement sensible demandé par un agent : exige une confirmation explicite en deux étapes */
export class ConfirmationRequiredError extends OperationError {
  constructor(public readonly reasons: string[]) {
    super(`confirmation explicite requise : ce changement ${reasons.join(' ; ')}. Relisez le brouillon avec preview_operations puis appelez decide_draft avec action: "publish" et confirmSensitive: true (ou pnpm mich drafts publish <id> --confirm).`)
  }
}

/** Les réglages du site ne sont publiés que par un propriétaire ; un éditeur peut les proposer en brouillon */
export class OwnerOnlyError extends OperationError {
  constructor() {
    super('réservé au propriétaire : seul un propriétaire peut publier un changement de réglages.')
  }
}

export interface ApplyResult {
  /** Avant/après lisible, fourni quand c'est un agent qui écrit */
  changes?: ChangeDiff[]
  revisions: number
  created: Record<string, string>
}

interface Context {
  tx: Tx
  actor: Actor
  changesetId: string | null
  message: string | null
  refs: Map<string, string>
  log: Change[]
}

async function record(ctx: Context, entity: string, entityId: string, action: typeof s.revisions.$inferInsert.action, before: unknown, after: unknown) {
  await ctx.tx.insert(s.revisions).values({
    entity,
    entityId,
    action,
    before: (before ?? null) as Record<string, unknown> | null,
    after: (after ?? null) as Record<string, unknown> | null,
    changesetId: ctx.changesetId,
    authorType: ctx.actor.type,
    authorId: ctx.actor.id,
    authorLabel: ctx.actor.label,
    message: ctx.message,
  })
  ctx.log.push({ entity, entityId, action, before: (before ?? null) as Change['before'], after: (after ?? null) as Change['after'] })
}

/** Une période (fermeture, congés…) ne peut pas finir avant de commencer */
function assertDates(entity: EntityName, row: Record<string, unknown>) {
  if (entity === 'scheduleException' && String(row.startsOn) > String(row.endsOn)) {
    throw new OperationError(`la date de fin précède la date de début (${row.startsOn} → ${row.endsOn})`)
  }
}

/** Retrouve une ligne par id, slug ou alias « $ref » d'une opération précédente */
async function findRow(ctx: Context, entity: EntityName, key: string): Promise<Row> {
  const { table, hasSlug } = TABLES[entity]
  const id = key.startsWith('$') ? ctx.refs.get(key) : key
  if (!id) throw new OperationError(`alias inconnu ${key}`)
  const t = table as any
  const where = hasSlug ? or(eq(t.id, id), eq(t.slug, id)) : eq(t.id, id)
  const [row] = await ctx.tx.select().from(table).where(where).limit(1)
  if (!row) throw new OperationError(`${entity} introuvable : ${key}`)
  return row as Row
}

function resolveId(ctx: Context, key: string): string {
  if (!key.startsWith('$')) return key
  const id = ctx.refs.get(key)
  if (!id) throw new OperationError(`alias inconnu ${key}`)
  return id
}

/** Remplace les alias « $ref » dans les champs *Id d'un objet */
function resolveRefs(ctx: Context, data: Record<string, unknown>) {
  return Object.fromEntries(Object.entries(data).map(([k, v]) =>
    [k, typeof v === 'string' && v.startsWith('$') && k.endsWith('Id') ? resolveId(ctx, v) : v]))
}

async function pizzaIngredientsSnapshot(tx: Tx, pizzaId: string) {
  const rows = await tx.select({ id: s.pizzaIngredients.ingredientId, stage: s.pizzaIngredients.stage, position: s.pizzaIngredients.position })
    .from(s.pizzaIngredients).where(eq(s.pizzaIngredients.pizzaId, pizzaId))
  const sorted = rows.sort((a, b) => a.position - b.position)
  return {
    avant: sorted.filter(r => r.stage === 'avant').map(r => r.id),
    apres: sorted.filter(r => r.stage === 'apres').map(r => r.id),
  }
}

/** Résout une liste d'ingrédients (id, slug ou nom) en ids, en créant ceux qui n'existent pas */
async function resolveIngredients(ctx: Context, keys: string[]): Promise<string[]> {
  const ids: string[] = []
  for (const key of keys) {
    const id = key.startsWith('$') ? resolveId(ctx, key) : key
    const slug = slugify(id)
    const [found] = await ctx.tx.select().from(s.ingredients)
      .where(or(eq(s.ingredients.id, id), eq(s.ingredients.slug, id), eq(s.ingredients.slug, slug))).limit(1)
    if (found) {
      ids.push(found.id)
      continue
    }
    const [created] = await ctx.tx.insert(s.ingredients).values({ slug, name: key.trim() }).returning()
    await record(ctx, 'ingredient', created!.id, 'create', null, created)
    ids.push(created!.id)
  }
  return ids
}

async function applyOne(ctx: Context, op: Operation, created: Record<string, string>) {
  switch (op.op) {
    case 'create': {
      const { table } = TABLES[op.entity]
      const data = ENTITY_SCHEMAS[op.entity].strict().parse(resolveRefs(ctx, op.data))
      assertDates(op.entity, data)
      const [row] = await ctx.tx.insert(table).values(data as any).returning()
      const id = (row as Row).id
      if (op.ref) ctx.refs.set(op.ref.startsWith('$') ? op.ref : `$${op.ref}`, id)
      created[op.ref ?? `${op.entity}:${Object.keys(created).length}`] = id
      await record(ctx, op.entity, id, 'create', null, row)
      return
    }
    case 'update': {
      const { table } = TABLES[op.entity]
      const before = await findRow(ctx, op.entity, op.id)
      const input = resolveRefs(ctx, op.data)
      const parsed = ENTITY_SCHEMAS[op.entity].partial().strict().parse(input) as Record<string, unknown>
      // Zod 4 applique les .default() même sous .partial() : on ne garde que les champs envoyés
      const data = Object.fromEntries(Object.entries(parsed).filter(([k]) => k in input))
      if (!Object.keys(data).length) throw new OperationError('aucun champ à modifier')
      assertDates(op.entity, { ...before, ...data })
      const [after] = await ctx.tx.update(table).set(data as any).where(eq((table as any).id, before.id)).returning()
      await record(ctx, op.entity, before.id, 'update', before, after)
      return
    }
    case 'archive':
    case 'restore': {
      const { table, archivable } = TABLES[op.entity]
      if (!archivable) throw new OperationError(`${op.entity} ne s'archive pas`)
      const before = await findRow(ctx, op.entity, op.id)
      const archivedAt = op.op === 'archive' ? new Date().toISOString() : null
      const [after] = await ctx.tx.update(table).set({ archivedAt } as any).where(eq((table as any).id, before.id)).returning()
      await record(ctx, op.entity, before.id, op.op, before, after)
      return
    }
    case 'delete': {
      const { table } = TABLES[op.entity]
      const before = await findRow(ctx, op.entity, op.id)
      await ctx.tx.delete(table).where(eq((table as any).id, before.id))
      await record(ctx, op.entity, before.id, 'delete', before, null)
      return
    }
    case 'setPizzaIngredients': {
      const pizza = await findRow(ctx, 'pizza', op.pizzaId)
      const before = await pizzaIngredientsSnapshot(ctx.tx, pizza.id)
      const avant = await resolveIngredients(ctx, op.avant)
      const apres = await resolveIngredients(ctx, op.apres)
      await ctx.tx.delete(s.pizzaIngredients).where(eq(s.pizzaIngredients.pizzaId, pizza.id))
      const rows = [
        ...avant.map((ingredientId, position) => ({ pizzaId: pizza.id, ingredientId, stage: 'avant' as const, position })),
        ...apres.map((ingredientId, position) => ({ pizzaId: pizza.id, ingredientId, stage: 'apres' as const, position })),
      ]
      if (rows.length) await ctx.tx.insert(s.pizzaIngredients).values(rows)
      await record(ctx, 'pizzaIngredients', pizza.id, 'update', before, { avant, apres })
      return
    }
    case 'setScheduleSlots': {
      const season = await findRow(ctx, 'season', op.seasonId)
      const before = await ctx.tx.select().from(s.scheduleSlots).where(eq(s.scheduleSlots.seasonId, season.id))
      const days = new Set(op.slots.map(sl => sl.weekday))
      if (days.size !== op.slots.length) throw new OperationError('un même jour apparaît deux fois')
      await ctx.tx.delete(s.scheduleSlots).where(eq(s.scheduleSlots.seasonId, season.id))
      const slots = []
      for (const slot of op.slots) {
        const location = await findRow(ctx, 'location', slot.locationId)
        slots.push({ ...slot, weekday: slot.weekday as Weekday, seasonId: season.id, locationId: location.id })
      }
      if (slots.length) await ctx.tx.insert(s.scheduleSlots).values(slots)
      await record(ctx, 'scheduleSlots', season.id, 'update', { slots: before }, { slots })
      return
    }
    case 'setMenuItems': {
      const menu = await findRow(ctx, 'menu', op.menuId)
      const before = await ctx.tx.select().from(s.menuItems).where(eq(s.menuItems.menuId, menu.id))
      await ctx.tx.delete(s.menuItems).where(eq(s.menuItems.menuId, menu.id))
      const items = []
      for (const item of op.items) {
        const pizza = await findRow(ctx, 'pizza', item.pizzaId)
        items.push({ ...item, menuId: menu.id, pizzaId: pizza.id })
      }
      if (items.length) await ctx.tx.insert(s.menuItems).values(items)
      await record(ctx, 'menuItems', menu.id, 'update', { items: before }, { items })
      return
    }
    case 'activateMenu': {
      const menu = await findRow(ctx, 'menu', op.menuId)
      const actives = await ctx.tx.select().from(s.menus).where(eq(s.menus.status, 'active'))
      for (const previous of actives.filter(m => m.id !== menu.id)) {
        const [after] = await ctx.tx.update(s.menus).set({ status: 'archived' }).where(eq(s.menus.id, previous.id)).returning()
        await record(ctx, 'menu', previous.id, 'update', previous, after)
      }
      const [after] = await ctx.tx.update(s.menus).set({ status: 'active', activatesOn: null }).where(eq(s.menus.id, menu.id)).returning()
      await record(ctx, 'menu', menu.id, 'update', menu, after)
      return
    }
    case 'setSetting': {
      const [before] = await ctx.tx.select().from(s.settings).where(eq(s.settings.key, op.key))
      const value = nextSetting(op.key, before?.value, op.value, op.mode)
      await ctx.tx.insert(s.settings).values({ key: op.key, value })
        .onConflictDoUpdate({ target: s.settings.key, set: { value, updatedAt: new Date().toISOString() } })
      await record(ctx, 'setting', op.key, before ? 'update' : 'create', before ? { value: before.value } : null, { value })
      return
    }
    case 'restoreRevision': {
      const [rev] = await ctx.tx.select().from(s.revisions).where(eq(s.revisions.id, op.revisionId))
      if (!rev) throw new OperationError(`révision introuvable : ${op.revisionId}`)
      await restoreRevision(ctx, rev, created)
      return
    }
  }
}

/** Une création ne s'annule pas tant que le site s'en sert */
async function assertUnused(tx: Tx, entity: EntityName, id: string) {
  const uses = {
    pizza: () => tx.select({ id: s.menuItems.menuId }).from(s.menuItems).innerJoin(s.menus, eq(s.menus.id, s.menuItems.menuId))
      .where(and(eq(s.menuItems.pizzaId, id), ne(s.menus.status, 'archived')))
      .unionAll(tx.select({ id: s.featuredPizzas.id }).from(s.featuredPizzas).where(and(eq(s.featuredPizzas.pizzaId, id), isNull(s.featuredPizzas.archivedAt)))),
    ingredient: () => tx.select({ id: s.pizzas.id }).from(s.pizzaIngredients).innerJoin(s.pizzas, eq(s.pizzas.id, s.pizzaIngredients.pizzaId))
      .where(and(eq(s.pizzaIngredients.ingredientId, id), isNull(s.pizzas.archivedAt))),
    location: () => tx.select({ id: s.scheduleSlots.id }).from(s.scheduleSlots).where(eq(s.scheduleSlots.locationId, id))
      .unionAll(tx.select({ id: s.scheduleExceptions.id }).from(s.scheduleExceptions).where(and(eq(s.scheduleExceptions.locationId, id), isNull(s.scheduleExceptions.archivedAt)))),
    menu: () => tx.select({ id: s.menus.id }).from(s.menus).where(and(eq(s.menus.id, id), eq(s.menus.status, 'active'))),
  }
  const rows = entity in uses ? await uses[entity as keyof typeof uses]() : []
  if (rows.length) throw new OperationError(`création impossible à annuler : « ${(await loadNames(tx)).get(id) ?? id} » est encore utilisé ailleurs`)
}

/** Remet une entité dans l'état « avant » d'une révision */
async function restoreRevision(ctx: Context, rev: typeof s.revisions.$inferSelect, created: Record<string, string>) {
  const before = rev.before as Record<string, any> | null
  switch (rev.entity) {
    case 'pizzaIngredients':
      return applyOne(ctx, { op: 'setPizzaIngredients', pizzaId: rev.entityId, avant: before?.avant ?? [], apres: before?.apres ?? [] }, created)
    case 'scheduleSlots':
      return applyOne(ctx, { op: 'setScheduleSlots', seasonId: rev.entityId, slots: before?.slots ?? [] }, created)
    case 'menuItems':
      return applyOne(ctx, { op: 'setMenuItems', menuId: rev.entityId, items: before?.items ?? [] }, created)
    case 'setting':
      if (before) return applyOne(ctx, { op: 'setSetting', key: rev.entityId, value: before.value, mode: 'replace' }, created)
      await ctx.tx.delete(s.settings).where(eq(s.settings.key, rev.entityId))
      await record(ctx, 'setting', rev.entityId, 'delete', rev.after, null)
      return
  }

  const entity = rev.entity as EntityName
  const meta = TABLES[entity]
  if (!meta) throw new OperationError(`révision non restaurable (${rev.entity})`)
  const table = meta.table as any

  if (!before) {
    await assertUnused(ctx.tx, entity, rev.entityId)
    // Annuler une création : on archive (ou supprime si l'entité ne s'archive pas)
    if (meta.archivable) {
      await applyOne(ctx, { op: 'archive', entity, id: rev.entityId }, created)
    }
    else {
      await ctx.tx.delete(table).where(eq(table.id, rev.entityId))
      await record(ctx, entity, rev.entityId, 'delete', rev.after, null)
    }
    ctx.log.at(-1)!.withdrawn = rev.authorType === 'token' || rev.authorType === 'mcp'
    return
  }

  const [current] = await ctx.tx.select().from(table).where(eq(table.id, rev.entityId))
  const { createdAt: _c, updatedAt: _u, ...values } = before
  if (current) {
    const [after] = await ctx.tx.update(table).set(values).where(eq(table.id, rev.entityId)).returning() as Row[]
    await record(ctx, entity, rev.entityId, 'restore', current, after)
  }
  else {
    const [after] = await ctx.tx.insert(table).values(values).returning() as Row[]
    await record(ctx, entity, rev.entityId, 'restore', null, after)
  }
}

/** Message lisible : erreurs Zod résumées, contrainte SQL plutôt que la requête complète */
function readable(error: unknown): string {
  if (error instanceof ZodError) return issuesText(error)
  if (!(error instanceof Error)) return String(error)
  return error.cause instanceof Error ? error.cause.message : error.message
}

function issuesText(error: ZodError) {
  return error.issues.map(e => `${e.path.join('.')} ${e.message}`.trim()).join(' ; ')
}

function parseOperations(rawOps: unknown[]): Operation[] {
  return rawOps.map((op, i) => {
    const parsed = operationSchema.safeParse(op)
    if (!parsed.success) throw new OperationError(issuesText(parsed.error), i)
    return parsed.data
  })
}

interface RunResult {
  created: Record<string, string>
  log: Change[]
  /** Raisons exigeant une confirmation explicite ; vide pour un acteur humain direct */
  needsConfirmation: string[]
}
interface RunOptions {
  changesetId?: string | null
  message?: string | null
  /** Évaluer les règles de sensibilité même quand c'est un acteur humain qui relit */
  judge?: boolean
}

/** Applique des opérations dans une transaction déjà ouverte, une révision par changement */
async function run(tx: Tx, ops: Operation[], actor: Actor, options: RunOptions = {}): Promise<RunResult> {
  const ctx: Context = { tx, actor, changesetId: options.changesetId ?? null, message: options.message ?? null, refs: new Map(), log: [] }
  const created: Record<string, string> = {}
  const allergens = isAgentActor(actor) || options.judge ? await loadAllergens(tx) : null
  for (const [i, op] of ops.entries()) {
    try {
      await applyOne(ctx, op, created)
    }
    catch (error) {
      throw new OperationError(readable(error), i)
    }
  }
  return { created, log: ctx.log, needsConfirmation: allergens ? await humanReasons(tx, ctx.log, allergens) : [] }
}

/** Dernier contrôle avant validation de la transaction : lever ici annule tout */
async function toResult(
  tx: Tx,
  { created, log, needsConfirmation }: RunResult,
  actor: Actor,
  options: { confirmSensitive?: boolean } = {},
): Promise<ApplyResult> {
  if (actor.type !== 'system' && actor.role !== 'owner' && log.some(c => c.entity === 'setting')) throw new OwnerOnlyError()
  if (needsConfirmation.length && !options.confirmSensitive) throw new ConfirmationRequiredError(needsConfirmation)
  return { revisions: log.length, created, ...(isAgentActor(actor) ? { changes: diffChanges(log, await loadNames(tx)) } : {}) }
}

/** Exécute `fn` dans une transaction toujours annulée : la base reste intacte */
async function rehearse<T>(db: Database, fn: (tx: Tx) => Promise<T>): Promise<T> {
  const rollback = new Error('répétition annulée')
  let result: T
  try {
    await db.transaction(async (tx) => {
      result = await fn(tx)
      throw rollback
    })
  }
  catch (error) {
    if (error !== rollback) throw error
  }
  return result!
}

/** Applique une liste d'opérations dans une transaction, en enregistrant une révision par changement */
export async function applyOperations(db: Database, rawOps: unknown[], actor: Actor, options: RunOptions = {}): Promise<ApplyResult> {
  const ops = parseOperations(rawOps)
  return db.transaction(async tx => toResult(tx, await run(tx, ops, actor, options), actor))
}

// ─── Changesets (brouillons) ─────────────────────────────────────────────

function changesetValues(title: string, operations: unknown[], actor: Actor) {
  return { title, operations, authorType: actor.type, authorId: actor.id, authorLabel: actor.label }
}

/** Opérations, ou leur calcul dans la transaction d'écriture (pour décider et écrire d'un seul tenant) */
export type OperationSource = unknown[] | ((tx: Tx) => Promise<unknown[]>)
const resolveOps = async (source: OperationSource, tx: Tx) => typeof source === 'function' ? source(tx) : source

/** Crée un brouillon, après une répétition complète : un brouillon enregistré est publiable en l'état */
export async function proposeChangeset(db: Database, title: string, source: OperationSource, actor: Actor) {
  const { rawOps, base, changes, needsConfirmation } = await rehearse(db, async (tx) => {
    const rawOps = await resolveOps(source, tx)
    const { log, needsConfirmation } = await run(tx, parseOperations(rawOps), actor)
    return { rawOps, needsConfirmation, base: baseOf(log), changes: diffChanges(log, await loadNames(tx)) }
  })
  const [changeset] = await db.insert(s.changesets).values({ ...changesetValues(title, rawOps, actor), base }).returning()
  return { ...changeset!, changes, needsConfirmation }
}

/** Avant/après de chaque fiche, sans rien écrire */
export async function previewOperations(db: Database, rawOps: unknown[], actor: Actor) {
  const ops = parseOperations(rawOps)
  return rehearse(db, async (tx) => {
    const { log, needsConfirmation } = await run(tx, ops, actor)
    return { needsConfirmation, changes: diffChanges(log, await loadNames(tx)) }
  })
}

const isDraft = (id: string) => and(eq(s.changesets.id, id), eq(s.changesets.status, 'draft'))

async function findDraft(db: Database | Tx, id: string) {
  const [changeset] = await db.select().from(s.changesets).where(isDraft(id))
  if (!changeset) throw new OperationError('brouillon introuvable ou déjà traité')
  return changeset
}

/** Explique pourquoi un brouillon est périmé, ou null s'il est toujours d'actualité */
async function staleReason(tx: Tx, saved: Record<string, string> | null, log: Change[]) {
  const keys = saved ? staleKeys(saved, baseOf(log)) : []
  if (!keys.length) return null
  const names = await loadNames(tx)
  const labels = new Set(keys.map((k) => {
    const id = k.slice(k.indexOf(':') + 1)
    const row = log.find(c => c.entityId === id)?.before
    return `« ${names.get(id) ?? row?.title ?? row?.note ?? id} »`
  }))
  return `brouillon périmé : ${[...labels].join(', ')} a changé depuis sa création. Rejetez-le puis refaites la proposition à partir du contenu actuel.`
}

/** Relit un brouillon : ce qu'il changerait aujourd'hui, et s'il est encore d'actualité */
export async function previewChangeset(db: Database, id: string, actor: Actor) {
  const changeset = await findDraft(db, id)
  return rehearse(db, async (tx) => {
    const { log, needsConfirmation } = await run(tx, parseOperations(changeset.operations), actor, { judge: true })
    return { title: changeset.title, needsConfirmation, stale: await staleReason(tx, changeset.base, log), changes: diffChanges(log, await loadNames(tx)) }
  })
}

export async function publishChangeset(db: Database, id: string, actor: Actor, options: { confirmSensitive?: boolean } = {}) {
  try {
    return await db.transaction(async (tx) => {
      const changeset = await findDraft(tx, id)
      const result = await run(tx, parseOperations(changeset.operations), actor, { changesetId: id, message: changeset.title })
      const stale = await staleReason(tx, changeset.base, result.log)
      if (stale) throw new OperationError(stale)
      const applied = await toResult(tx, result, actor, { confirmSensitive: options.confirmSensitive === true })
      await tx.update(s.changesets).set({ status: 'published', decidedAt: new Date().toISOString(), decidedBy: actor.label, error: null })
        .where(eq(s.changesets.id, id))
      return applied
    })
  }
  catch (error) {
    // Un brouillon qui attend une confirmation explicite ou un propriétaire n'est pas en erreur
    if (error instanceof ConfirmationRequiredError || error instanceof OwnerOnlyError) throw error
    await db.update(s.changesets).set({ error: error instanceof Error ? error.message : String(error) })
      .where(isDraft(id))
    throw error
  }
}

export async function discardChangeset(db: Database, id: string, actor: Actor) {
  const [row] = await db.update(s.changesets)
    .set({ status: 'discarded', decidedAt: new Date().toISOString(), decidedBy: actor.label })
    .where(isDraft(id)).returning()
  if (!row) throw new OperationError('brouillon introuvable ou déjà traité')
  return row
}

/** Écrit directement (changeset publié immédiatement) : garde une trace homogène dans l'historique */
export async function commitOperations(db: Database, title: string, source: OperationSource, actor: Actor) {
  return db.transaction(async tx => commitIn(tx, title, await resolveOps(source, tx), actor))
}

async function commitIn(tx: Tx, title: string, rawOps: unknown[], actor: Actor) {
  const ops = parseOperations(rawOps)
  const [changeset] = await tx.insert(s.changesets)
    .values({ ...changesetValues(title, rawOps, actor), status: 'published', decidedAt: new Date().toISOString(), decidedBy: actor.label })
    .returning()
  const result = await run(tx, ops, actor, { changesetId: changeset!.id, message: title })
  return { changesetId: changeset!.id, ...await toResult(tx, result, actor) }
}

// ─── Annulation d'un changement entier ───────────────────────────────────

/** Calcule les opérations qui défont un changement publié ; refuse si une fiche a bougé depuis */
export async function undoOperations(db: Database | Tx, changesetId: string): Promise<{ title: string, operations: Operation[] }> {
  const [changeset] = await db.select().from(s.changesets).where(and(eq(s.changesets.id, changesetId), eq(s.changesets.status, 'published')))
  if (!changeset) throw new OperationError(`changement publié introuvable : ${changesetId}`)

  // rowid donne l'ordre d'écriture exact, y compris au sein d'une même milliseconde
  const rowid = sql<number>`${s.revisions}.rowid`
  const own = await db.select().from(s.revisions).where(eq(s.revisions.changesetId, changesetId)).orderBy(asc(rowid))
  if (!own.length) throw new OperationError('ce changement n\'a rien modifié')
  const ids = [...new Set(own.map(r => r.entityId))]

  // Par id seul : une pizza dont seuls les ingrédients ont changé depuis compte aussi comme modifiée
  const [last] = await db.select({ n: sql<number>`max(${rowid})` }).from(s.revisions).where(eq(s.revisions.changesetId, changesetId))
  const later = await db.select().from(s.revisions).where(and(inArray(s.revisions.entityId, ids), sql`${rowid} > ${last!.n}`))
  if (later.length) {
    const names = await loadNames(db)
    const labels = new Set(later.map(r => `« ${names.get(r.entityId) ?? r.before?.title ?? r.after?.title ?? r.entityId} »`))
    throw new OperationError(`annulation refusée : ${[...labels].join(', ')} a été modifié depuis. Corrigez la fiche directement, ou annulez d'abord le changement le plus récent.`)
  }

  const created = new Map(own.filter(r => r.before === null).map(r => [r.entityId, r.entity]))
  const shared = new Set((await db.select({ id: s.pizzaIngredients.ingredientId }).from(s.pizzaIngredients)
    .where(and(
      inArray(s.pizzaIngredients.ingredientId, ids),
      sql`${s.pizzaIngredients.pizzaId} not in (select ${s.revisions.entityId} from ${s.revisions} where ${s.revisions.changesetId} = ${changesetId})`,
    ))).map(r => r.id))

  const steps = own.reverse()
    // Une fiche créée puis archivée garde sa recette ou ses créneaux : elle peut resservir de modèle
    .filter(r => r.entity in TABLES || r.entity === 'setting' || !created.has(r.entityId) || created.get(r.entityId) === 'menu')
    // Un ingrédient créé au passage reste s'il sert déjà à une autre pizza
    .filter(r => !(r.entity === 'ingredient' && r.before === null && shared.has(r.entityId)))
  // Les ingrédients en dernier, une fois les pizzas qui les citent remises en état
  const isNewIngredient = (r: typeof steps[number]) => r.entity === 'ingredient' && r.before === null
  const ordered = [...steps.filter(r => !isNewIngredient(r)), ...steps.filter(isNewIngredient)]
  return { title: `Annulation : ${changeset.title}`, operations: ordered.map(r => ({ op: 'restoreRevision' as const, revisionId: r.id })) }
}

/** Annule un changement publié en entier, dans une seule transaction */
export async function undoChangeset(db: Database, changesetId: string, actor: Actor) {
  return db.transaction(async (tx) => {
    const { title, operations } = await undoOperations(tx, changesetId)
    return commitIn(tx, title, operations, actor)
  })
}

export async function revisionsFor(db: Database, entity: string, ids: string[]) {
  if (!ids.length) return []
  return db.select().from(s.revisions).where(and(eq(s.revisions.entity, entity), inArray(s.revisions.entityId, ids)))
}
