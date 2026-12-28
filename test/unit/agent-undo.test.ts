import { eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'
import * as schema from '../../server/database/schema'
import { exportBackup } from '../../server/services/backup'
import { applyOperations, commitOperations, publishChangeset, undoChangeset, type Actor } from '../../server/services/operations'
import { freshDb, mcpClient, type TestDb } from './helpers/mcp'

const human: Actor = { type: 'user', id: null, label: 'Maxime', role: 'owner' }
let db: TestDb
beforeEach(async () => {
  db = await freshDb()
})

/** Contenu visible : hors fiches archivées, que l'annulation d'une création laisse derrière elle */
async function live() {
  const b = await exportBackup(db, new Date(0))
  return Object.fromEntries(Object.entries(b).map(([k, v]) => [k, Array.isArray(v) ? v.filter(r => !('archived' in r && r.archived)) : v]))
}
const commit = (title: string, ...ops: unknown[]) => commitOperations(db, title, ops, human)
const newPizza = { op: 'create', entity: 'pizza', ref: '$p', data: { slug: 'la-neuve', name: 'La Neuve', baseKind: 'tomate', baseLabel: 'Tomate', priceCents: 1500 } }

describe('undo_change', () => {
  it('annule une pizza du moment complète, créations comprises', async () => {
    const before = await live()
    const call = await mcpClient(db)
    const done = await call('set-pizza-du-moment', { newPizza: { name: 'La Truffe', baseKind: 'creme', baseLabel: 'Crème', priceEuros: 19.5, avant: ['Mozzarella Fior di Latte'], apres: ['Truffe inédite'] }, publish: true })
    expect(done.data.status, done.text).toBe('published')
    expect(await live()).not.toEqual(before)

    await undoChangeset(db, done.data.changesetId, human)
    expect(await live()).toEqual(before)
    // La pizza archivée garde sa recette : elle peut resservir de modèle
    const pizza = (await exportBackup(db)).pizzas.find(p => p.name === 'La Truffe')!
    expect(pizza).toMatchObject({ archived: true, apres: ['truffe-inedite'] })
  })

  it('annule une fermeture, un réglage et un changement de carte', async () => {
    const before = await live()
    const { changesetId } = await commit('Tout',
      { op: 'create', entity: 'scheduleException', data: { kind: 'closed', startsOn: '2027-01-04', endsOn: '2027-01-05' } },
      { op: 'setSetting', key: 'site.contact', value: { phone: '06 11 22 33 44' } },
      { op: 'create', entity: 'menu', ref: '$m', data: { slug: 'ete', name: 'Été' } },
      { op: 'setMenuItems', menuId: '$m', items: [{ pizzaId: 'la-margherita', section: 'rouges', position: 0 }] },
      { op: 'activateMenu', menuId: '$m' },
    )
    await undoChangeset(db, changesetId, human)
    expect(await live()).toEqual(before)
    const items = await db.select().from(schema.menuItems)
    const menus = new Set((await db.select().from(schema.menus)).map(m => m.id))
    expect(items.every(i => menus.has(i.menuId))).toBe(true)
  })

  it('une annulation s’annule à son tour, mais un même changement ne s’annule pas deux fois', async () => {
    const { changesetId } = await commit('Prix', { op: 'update', entity: 'pizza', id: 'la-margherita', data: { priceCents: 1200 } })
    const after = await live()
    const undo = await undoChangeset(db, changesetId, human)
    await expect(undoChangeset(db, changesetId, human)).rejects.toThrow(/modifié depuis/)
    await undoChangeset(db, undo.changesetId, human)
    expect(await live()).toEqual(after)
  })

  it('refuse si une des fiches a été modifiée depuis, même hors changeset ou sur ses ingrédients', async () => {
    const edit = { op: 'update', entity: 'pizza', id: 'la-margherita', data: { priceCents: 1200 } }
    const first = await commit('Prix', edit)
    await applyOperations(db, [{ op: 'setPizzaIngredients', pizzaId: 'la-margherita', avant: ['Basilic'], apres: [] }], human)
    await expect(undoChangeset(db, first.changesetId, human)).rejects.toThrow(/La Margherita.*modifié depuis/)
    const [pizza] = await db.select().from(schema.pizzas).where(eq(schema.pizzas.slug, 'la-margherita'))
    expect(pizza?.priceCents).toBe(1200)
  })

  it('refuse d’archiver une création utilisée ailleurs depuis', async () => {
    const { changesetId, created } = await commit('Pizza', newPizza)
    await commit('PDM', { op: 'create', entity: 'featured', data: { pizzaId: created.$p, title: 'Star' } })
    await expect(undoChangeset(db, changesetId, human)).rejects.toThrow(/encore utilisé/)
  })

  it('garde un ingrédient créé au passage s’il sert à une autre pizza', async () => {
    const { changesetId } = await commit('Pizza', newPizza, { op: 'setPizzaIngredients', pizzaId: '$p', avant: ['Inédit'], apres: [] })
    await commit('Autre', { op: 'setPizzaIngredients', pizzaId: 'la-margherita', avant: ['Inédit'], apres: [] })
    await undoChangeset(db, changesetId, human)
    const backup = await exportBackup(db)
    expect(backup.pizzas.find(p => p.slug === 'la-neuve')?.archived).toBe(true)
    expect(backup.ingredients.find(i => i.slug === 'inedit')?.archived).toBe(false)
  })

  it('par défaut un agent propose l’annulation, périmée si la fiche change avant validation', async () => {
    const { changesetId } = await commit('Prix', { op: 'update', entity: 'pizza', id: 'la-margherita', data: { priceCents: 1200 } })
    const call = await mcpClient(db, ['read', 'write'])
    const { data } = await call('undo-change', { changesetId })
    expect(data).toMatchObject({ status: 'draft', changes: [expect.objectContaining({ name: 'La Margherita' })] })
    await commit('Entre-temps', { op: 'update', entity: 'pizza', id: 'la-margherita', data: { priceCents: 1300 } })
    await expect(publishChangeset(db, data.changesetId, human)).rejects.toThrow(/périmé/)
  })

  it('refuse un brouillon ou un changement inconnu', async () => {
    await expect(undoChangeset(db, 'nope', human)).rejects.toThrow(/introuvable/)
  })
})
