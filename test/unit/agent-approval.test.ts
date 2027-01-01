import { eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'
import * as schema from '../../server/database/schema'
import { applyOperations, commitOperations, proposeChangeset, type Actor } from '../../server/services/operations'
import { freshDb, mcpClient, type TestDb } from './helpers/mcp'

const human: Actor = { type: 'user', id: null, label: 'Maxime', role: 'owner' }
const agent: Actor = { type: 'token', id: 't', label: 'IA', role: 'owner' }
let db: TestDb
let call: Awaited<ReturnType<typeof mcpClient>>
beforeEach(async () => {
  db = await freshDb()
  await db.update(schema.pizzas).set({ extraAllergens: ['sesame'] }).where(eq(schema.pizzas.slug, 'la-margherita'))
  // Ici, seul l'ingrédient « Noix » apporte l'allergène
  await db.update(schema.pizzas).set({ extraAllergens: [] }).where(eq(schema.pizzas.slug, 'la-zucca'))
  call = await mcpClient(db)
})
const publish = (...operations: unknown[]) => call('apply-operations', { title: 'Test agent', operations, publish: true })
const activeMenu = async () => {
  const [menu] = await db.select().from(schema.menus).where(eq(schema.menus.status, 'active'))
  const items = (await db.select().from(schema.menuItems).where(eq(schema.menuItems.menuId, menu!.id))).map(({ pizzaId, section, position }) => ({ pizzaId, section, position }))
  return { id: menu!.id, items }
}

describe('un agent avec la portée publish publie seul les changements courants', () => {
  it.each([
    ['un prix', { op: 'update', entity: 'pizza', id: 'la-margherita', data: { priceCents: 1200 } }],
    ['une fermeture', { op: 'create', entity: 'scheduleException', data: { kind: 'closed', startsOn: '2027-01-04', endsOn: '2027-01-05' } }],
    ['l’accroche', { op: 'setSetting', key: 'site.pitch', value: { text: 'Neuf' } }],
    ['un allergène en plus', { op: 'update', entity: 'pizza', id: 'la-margherita', data: { extraAllergens: ['sesame', 'soja'] } }],
  ])('%s', async (_, op) => {
    expect((await publish(op)).data).toMatchObject({ status: 'published' })
  })

  it('la pizza du moment, puis son annulation', async () => {
    const done = await call('set-pizza-du-moment', { newPizza: { name: 'La Truffe', baseKind: 'creme', baseLabel: 'Crème', priceEuros: 19, avant: ['A1', 'A2', 'A3', 'A4', 'A5', 'A6'] }, publish: true })
    expect(done.data, done.text).toMatchObject({ status: 'published' })
    expect((await call('undo-change', { changesetId: done.data.changesetId, publish: true })).data).toMatchObject({ status: 'published' })
  })
})

describe('un humain doit valider les changements sensibles', () => {
  const cases: [string, () => Promise<unknown[]> | unknown[], RegExp][] = [
    ['mentions légales', () => [{ op: 'setSetting', key: 'site.contact', value: { siret: '91242225000099' } }], /contact/],
    ['téléphone', () => [{ op: 'setSetting', key: 'site.contact', value: { phone: '0611223344' } }], /contact/],
    ['marque', () => [{ op: 'setSetting', key: 'site.brand', value: { name: 'Autre' } }], /marque/],
    ['allergène retiré', () => [{ op: 'update', entity: 'pizza', id: 'la-margherita', data: { extraAllergens: [] } }], /allergène.*sesame/],
    ['allergène perdu avec un ingrédient', () => [{ op: 'setPizzaIngredients', pizzaId: 'la-zucca', avant: ['Mozzarella Fior di Latte'], apres: [] }], /allergène.*fruits-a-coque/],
    ['archivage', () => [{ op: 'archive', entity: 'pizza', id: 'la-margherita' }], /archive/],
    ['changement de carte', async () => [{ op: 'create', entity: 'menu', ref: '$m', data: { slug: 'ete', name: 'Été' } }, { op: 'activateMenu', menuId: '$m' }], /carte en ligne/],
    ['carte créée directement active', () => [{ op: 'create', entity: 'menu', data: { slug: 'ete', name: 'Été', status: 'active' } }], /carte en ligne/],
    ['pizza retirée de la carte', async () => {
      const { id, items } = await activeMenu()
      return [{ op: 'setMenuItems', menuId: id, items: items.slice(1) }]
    }, /retire 1 pizza/],
    ['modification en masse', async () => (await activeMenu()).items.slice(0, 6).map(i => ({ op: 'update', entity: 'pizza', id: i.pizzaId, data: { priceCents: 1000 } })), /6 fiches/],
    ['pizza du moment archivée sans remplaçante', async () => {
      const [f] = await db.select().from(schema.featuredPizzas)
      await db.update(schema.featuredPizzas).set({ archivedAt: null }).where(eq(schema.featuredPizzas.id, f!.id))
      return [{ op: 'archive', entity: 'featured', id: f!.id }]
    }, /archive/],
  ]

  it.each(cases)('%s : publication directe transformée en brouillon', async (_, build, reason) => {
    const before = (await db.select().from(schema.revisions)).length
    const res = await publish(...await build())
    expect(res.data, res.text).toMatchObject({ status: 'draft' })
    expect(res.data.needsHuman.join(' ')).toMatch(reason)
    expect(await db.select().from(schema.revisions)).toHaveLength(before)
  })

  it.each(cases)('%s : decide_draft refusé à l’agent, accepté pour un humain', async (_, build, reason) => {
    const draft = await proposeChangeset(db, 'Sensible', await build(), agent)
    const res = await call('drafts', { changesetId: draft.id, action: 'publish' })
    expect(res.ok).toBe(false)
    expect(res.text).toMatch(/validation humaine/)
    expect(res.text).toMatch(reason)
    const [row] = await db.select().from(schema.changesets).where(eq(schema.changesets.id, draft.id))
    expect(row).toMatchObject({ status: 'draft', error: null })
    const { publishChangeset } = await import('../../server/services/operations')
    await publishChangeset(db, draft.id, human)
  })

  it('la restauration d’une révision ne contourne pas la règle', async () => {
    const { changesetId } = await commitOperations(db, 'Boisson', [{ op: 'create', entity: 'drink', data: { name: 'Eau', priceCents: 100 } }], human)
    const [rev] = await db.select().from(schema.revisions).where(eq(schema.revisions.changesetId, changesetId))
    expect((await publish({ op: 'restoreRevision', revisionId: rev!.id })).data.status).toBe('draft')
    expect((await call('undo-change', { changesetId, publish: true })).data.status).toBe('draft')
  })

  it('la règle vit dans le moteur d’écriture, pas seulement dans les outils', async () => {
    const op = { op: 'setSetting', key: 'site.brand', value: { name: 'Autre' } }
    await expect(applyOperations(db, [op], agent)).rejects.toThrow(/validation humaine/)
    await expect(commitOperations(db, 'x', [op], agent)).rejects.toThrow(/validation humaine/)
    await commitOperations(db, 'x', [op], human)
  })

  it('l’aperçu annonce la validation humaine', async () => {
    const { data } = await call('preview-operations', { operations: [{ op: 'archive', entity: 'pizza', id: 'la-margherita' }] })
    expect(data.needsHuman).toHaveLength(1)
  })
})
