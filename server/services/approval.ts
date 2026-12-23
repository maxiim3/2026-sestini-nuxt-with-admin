import * as s from '../database/schema'
import type { Database } from '../utils/db'
import { loadPizzas } from './catalog'
import { type Change, isUnchanged, type Tx } from './changes'

/** Au-delà, un agent ne publie plus seul : une erreur de masse doit être relue */
export const BULK_LIMIT = 5

/** Réglages qu'un agent peut publier seul ; tous les autres (contact, mentions légales, marque) sont sensibles */
const ROUTINE_SETTINGS = new Set(['site.features', 'site.pitch'])
const SETTING_LABELS: Record<string, string> = {
  'site.contact': 'modifie le contact ou les mentions légales',
  'site.brand': 'modifie la marque',
}

type Allergens = Map<string, { name: string, allergens: string[] }>

/** Allergènes affichés au public, fiche par fiche */
export async function loadAllergens(tx: Tx): Promise<Allergens> {
  const [pizzas, ingredients, desserts] = await Promise.all([
    loadPizzas(tx as unknown as Database),
    tx.select().from(s.ingredients),
    tx.select().from(s.desserts),
  ])
  return new Map([...pizzas, ...ingredients, ...desserts].map(r => [r.id, { name: r.name, allergens: r.allergens }]))
}

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`

/**
 * Raisons pour lesquelles un humain doit valider. Jugé sur les effets réels, pas
 * sur la forme des opérations : une restauration ou une annulation suit la même règle.
 */
export async function humanReasons(tx: Tx, log: Change[], before: Allergens): Promise<string[]> {
  const changes = log.filter(c => !isUnchanged(c))
  const reasons = new Set<string>()

  const lost: string[] = []
  const after = await loadAllergens(tx)
  for (const [id, { name, allergens }] of before) {
    const gone = allergens.filter(a => !(after.get(id)?.allergens ?? allergens).includes(a))
    if (gone.length) lost.push(`${name} (${gone.join(', ')})`)
  }
  if (lost.length) reasons.add(`retire un allergène affiché : ${lost.slice(0, 5).join(' ; ')}${lost.length > 5 ? '…' : ''}`)

  const activeMenus = new Set((await tx.select().from(s.menus)).filter(m => m.status === 'active').map(m => m.id))
  // Remplacer la pizza du moment archive la précédente : c'est un geste courant
  const newFeatured = changes.some(c => c.entity === 'featured' && c.after && !c.after.archivedAt && (!c.before || c.before.archivedAt))

  for (const c of changes) {
    if (c.entity === 'setting' && !ROUTINE_SETTINGS.has(c.entityId)) reasons.add(SETTING_LABELS[c.entityId] ?? `modifie le réglage ${c.entityId}`)

    const archived = Boolean(c.after?.archivedAt && !c.before?.archivedAt)
      || (c.entity === 'menu' && c.after?.status === 'archived' && c.before?.status !== 'archived')
    const replaced = c.entity === 'featured' && archived && newFeatured
    if ((archived || c.action === 'delete') && !replaced && !c.withdrawn) {
      const row = c.before ?? c.after ?? {}
      reasons.add(`${c.action === 'delete' ? 'supprime' : 'archive'} « ${row.name ?? row.title ?? row.label ?? row.note ?? c.entityId} »`)
    }

    if (c.entity === 'menu' && c.before?.status !== c.after?.status && [c.before?.status, c.after?.status].includes('active')) {
      reasons.add('change la carte en ligne')
    }
    if (c.entity === 'menuItems' && activeMenus.has(c.entityId)) {
      const kept = new Set((c.after!.items as { pizzaId: string }[]).map(i => i.pizzaId))
      const removed = (c.before!.items as { pizzaId: string }[]).filter(i => !kept.has(i.pizzaId)).length
      if (removed) reasons.add(`retire ${plural(removed, 'pizza')} de la carte en ligne`)
    }
    if (c.entity === 'scheduleSlots') {
      const kept = new Set((c.after!.slots as { weekday: number }[]).map(sl => sl.weekday))
      const removed = (c.before!.slots as { weekday: number }[]).filter(sl => !kept.has(sl.weekday)).length
      if (removed) reasons.add(`retire ${plural(removed, 'jour')} de la semaine type`)
    }
  }

  // Les ingrédients créés ou retirés au passage avec une pizza ne comptent pas
  const touched = new Set(changes.filter(c => !(c.entity === 'ingredient' && (c.action === 'create' || c.withdrawn))).map(c => c.entityId))
  if (touched.size > BULK_LIMIT) reasons.add(`modifie ${touched.size} fiches d'un coup (plus de ${BULK_LIMIT})`)
  return [...reasons]
}
