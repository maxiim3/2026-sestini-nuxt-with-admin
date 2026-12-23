import { createHash } from 'node:crypto'
import { FIELD_LABELS } from '../../shared/backup'
import { stable } from '../../shared/domain/stable'
import * as s from '../database/schema'
import type { Database } from '../utils/db'

export type Tx = Parameters<Parameters<Database['transaction']>[0]>[0]
type Rec = Record<string, unknown>

/** Un changement appliqué par le moteur d'écriture, tel qu'il est consigné dans l'historique */
export interface Change {
  entity: string
  entityId: string
  action: typeof s.revisions.$inferInsert.action
  before: Rec | null
  after: Rec | null
  /** Création d'un agent qu'on annule : il retire ce qu'il avait lui-même ajouté */
  withdrawn?: boolean
}

export interface ChangeDiff {
  entity: string
  entityId: string
  name: string
  action: string
  /** Champs modifiés, valeurs mises en forme ; before absent pour une création */
  fields: { label: string, before?: string, after: string }[]
}

/** Même résumé en une ligne par champ, pour un agent : « Prix (€) : 11,50 € → 12,00 € » */
export function toText(changes: ChangeDiff[]) {
  return changes.map(({ fields, ...c }) => ({
    ...c,
    details: fields.map(f => f.before === undefined ? `${f.label} : ${f.after}` : `${f.label} : ${f.before} → ${f.after}`),
  }))
}

const ACTIONS: Record<Change['action'], string> = {
  create: 'création',
  update: 'modification',
  archive: 'archivage',
  restore: 'restauration',
  delete: 'suppression',
}
const DAYS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche']
/** Champs techniques, sans intérêt pour comparer ou relire */
const TECHNICAL = new Set(['id', 'createdAt', 'updatedAt'])

function content(row: Rec | null): Rec {
  return Object.fromEntries(Object.entries(row ?? {}).filter(([k]) => !TECHNICAL.has(k)))
}

export function isUnchanged(c: Change) {
  return Boolean(c.before && c.after) && stable(content(c.before)) === stable(content(c.after))
}

// ─── État de départ d'un brouillon ────────────────────────────────────────

/** Empreinte d'un état, indépendante des dates techniques et de l'ordre des listes */
function fingerprint(state: Rec) {
  const rows = (list: unknown) => (list as Rec[]).map(({ id: _i, seasonId: _s, menuId: _m, ...r }) => stable(r)).sort()
  const value = Array.isArray(state.slots) ? rows(state.slots) : Array.isArray(state.items) ? rows(state.items) : content(state)
  return createHash('sha256').update(stable(value)).digest('hex').slice(0, 16)
}

/**
 * État, avant changement, de chaque fiche existante touchée. Enregistré avec un
 * brouillon et recalculé à la publication : s'il diffère, le brouillon est périmé.
 */
export function baseOf(changes: Change[]): Record<string, string> {
  const created = new Set<string>()
  const base: Record<string, string> = {}
  for (const c of changes) {
    const key = `${c.entity}:${c.entityId}`
    if (c.before === null) created.add(c.entityId)
    if (created.has(c.entityId) || key in base) continue
    base[key] = fingerprint(c.before!)
  }
  return base
}

/** Fiches (« entité:id ») dont l'état a changé entre deux relevés */
export function staleKeys(saved: Record<string, string>, current: Record<string, string>) {
  return [...new Set([...Object.keys(saved), ...Object.keys(current)])].filter(k => saved[k] !== current[k])
}

// ─── Lecture humaine ──────────────────────────────────────────────────────

/** Noms des fiches citées par id dans les changements */
export async function loadNames(tx: Tx | Database): Promise<Map<string, string>> {
  // Ensemble : le client de la base les envoie en un seul aller-retour
  const rows = await Promise.all([s.pizzas, s.ingredients, s.locations, s.menus, s.seasons]
    .map(table => tx.select({ id: table.id, name: table.name }).from(table)))
  return new Map(rows.flat().map(row => [row.id, row.name]))
}

/** Résumé avant/après de chaque changement réel */
export function diffChanges(changes: Change[], names: Map<string, string>): ChangeDiff[] {
  const nameOf = (id: unknown) => names.get(String(id)) ?? String(id)

  const show = (field: string, v: unknown): string => {
    if (v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length)) return '—'
    if (field === 'priceCents') return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(Number(v) / 100)
    if (field.endsWith('Id')) return nameOf(v)
    if (typeof v === 'boolean') return v ? 'oui' : 'non'
    if (field === 'avant' || field === 'apres') return (v as string[]).map(nameOf).join(', ')
    if (Array.isArray(v)) return v.map(x => typeof x === 'object' ? JSON.stringify(x) : String(x)).join(', ')
    return typeof v === 'object' ? JSON.stringify(v) : String(v)
  }
  /** Listes imbriquées remises à plat, une entrée par jour, par pizza ou par langue */
  const flatten = (c: Change, row: Rec | null): Rec => {
    if (!row) return {}
    if (c.entity === 'setting') return row.value && typeof row.value === 'object' ? row.value as Rec : { valeur: row.value }
    if (c.entity === 'scheduleSlots') {
      return Object.fromEntries((row.slots as Rec[]).map(sl => [DAYS[Number(sl.weekday) - 1]!, `${nameOf(sl.locationId)}, ${sl.opensAt}${sl.closesAt ? ` à ${sl.closesAt}` : ''}`]))
    }
    if (c.entity === 'menuItems') {
      return Object.fromEntries((row.items as Rec[]).map(i => [nameOf(i.pizzaId), `${i.section} n° ${Number(i.position) + 1}`]))
    }
    const { i18n, archivedAt, ...rest } = content(row)
    const translations = Object.entries((i18n ?? {}) as Record<string, Rec>)
      .flatMap(([locale, fields]) => Object.entries(fields).map(([k, v]) => [`${FIELD_LABELS[k] ?? k} (${locale})`, v]))
    return { ...rest, archived: Boolean(archivedAt), ...Object.fromEntries(translations) }
  }

  return changes.filter(c => !isUnchanged(c)).map((c) => {
    const before = flatten(c, c.before)
    const after = flatten(c, c.after)
    const label = (field: string) => c.entity === 'setting' ? field : FIELD_LABELS[field] ?? field
    const fields = c.action === 'delete'
      ? []
      : [...new Set([...Object.keys(before), ...Object.keys(after)])]
          .filter(f => stable(before[f]) !== stable(after[f]))
          .filter(f => c.before || (show(f, after[f]) !== '—' && after[f] !== false))
          .map(f => ({ label: label(f), ...(c.before ? { before: show(f, before[f]) } : {}), after: show(f, after[f]) }))
    const row = c.after ?? c.before ?? {}
    const name = row.name ?? row.title ?? row.label ?? row.note ?? names.get(c.entityId) ?? (c.entity === 'scheduleException' ? `${row.startsOn} → ${row.endsOn}` : c.entityId)
    return { entity: c.entity, entityId: c.entityId, name: String(name), action: ACTIONS[c.action], fields }
  })
}
