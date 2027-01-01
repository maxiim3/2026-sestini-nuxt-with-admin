import { eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'
import * as schema from '../../server/database/schema'
import { exportBackup } from '../../server/services/backup'
import { commitOperations, proposeChangeset, publishChangeset, type Actor } from '../../server/services/operations'
import { freshDb, mcpClient, type TestDb } from './helpers/mcp'

const human: Actor = { type: 'user', id: null, label: 'Maxime', role: 'owner' }
const update = (id: string, data: Record<string, unknown>) => ({ op: 'update', entity: 'pizza', id, data })

let db: TestDb
beforeEach(async () => {
  db = await freshDb()
})
const status = async (id: string) => (await db.select().from(schema.changesets).where(eq(schema.changesets.id, id)))[0]

describe('preview_operations', () => {
  it('montre un avant/après lisible sans rien écrire', async () => {
    const before = await exportBackup(db, new Date(0))
    const call = await mcpClient(db, ['read'])
    const { data, ok, text } = await call('preview-operations', { operations: [
      update('la-margherita', { priceCents: 1200, extraAllergens: ['sesame'] }),
      { op: 'setPizzaIngredients', pizzaId: 'la-margherita', avant: ['Basilic', 'Inédit'], apres: [] },
      { op: 'setSetting', key: 'site.contact', value: { company: 'EI Mich' } },
      { op: 'create', entity: 'scheduleException', data: { kind: 'closed', startsOn: '2027-01-04', endsOn: '2027-01-05', note: 'Congés' } },
    ] })
    expect(ok, text).toBe(true)
    const line = (entity: string) => data.changes.find((c: { entity: string }) => c.entity === entity)
    expect(line('pizza')).toMatchObject({ name: 'La Margherita', action: 'modification' })
    expect(line('pizza').details.join('\n')).toMatch(/Prix \(€\) : 11,50\s€ → 12,00\s€/)
    expect(line('pizza').details.join('\n')).toMatch(/Allergènes en plus : — → sesame/)
    expect(line('pizzaIngredients')).toMatchObject({ name: 'La Margherita' })
    expect(line('pizzaIngredients').details[0]).toMatch(/→ Basilic, Inédit$/)
    expect(line('setting').details).toEqual([expect.stringMatching(/^company : .+ → EI Mich$/)])
    expect(line('scheduleException')).toMatchObject({ name: 'Congés', action: 'création' })
    expect(await exportBackup(db, new Date(0))).toEqual(before)
    expect(await db.select().from(schema.changesets)).toHaveLength(0)
    expect(await db.select().from(schema.revisions)).toHaveLength(0)
  })

  it('relit un brouillon existant et signale s’il est périmé', async () => {
    const draft = await proposeChangeset(db, 'Prix', [update('la-margherita', { priceCents: 1200 })], human)
    const call = await mcpClient(db, ['read'])
    expect((await call('preview-operations', { changesetId: draft.id })).data).toMatchObject({ title: 'Prix', stale: null })
    await commitOperations(db, 'Autre', [update('la-margherita', { priceCents: 1300 })], human)
    expect((await call('preview-operations', { changesetId: draft.id })).data.stale).toMatch(/La Margherita/)
  })

  it('exige soit des opérations, soit un brouillon', async () => {
    const call = await mcpClient(db, ['read'])
    expect((await call('preview-operations', {})).ok).toBe(false)
  })
})

describe('brouillon périmé', () => {
  it('n’écrase pas une modification faite entre-temps', async () => {
    const [menu] = await db.select().from(schema.menus).where(eq(schema.menus.status, 'active'))
    const items = (await db.select().from(schema.menuItems).where(eq(schema.menuItems.menuId, menu!.id))).map(({ pizzaId, section, position }) => ({ pizzaId, section, position }))
    const draft = await proposeChangeset(db, 'Vieille carte', [{ op: 'setMenuItems', menuId: menu!.id, items: items.slice(1) }], human)
    await commitOperations(db, 'Entre-temps', [{ op: 'setMenuItems', menuId: menu!.id, items: items.slice(0, -1) }], human)

    await expect(publishChangeset(db, draft.id, human)).rejects.toThrow(/périmé/)
    expect(await db.select().from(schema.menuItems).where(eq(schema.menuItems.menuId, menu!.id))).toHaveLength(items.length - 1)
    expect(await status(draft.id)).toMatchObject({ status: 'draft', error: expect.stringMatching(/périmé/) })
  })

  it('repère un changement de carte active', async () => {
    const add = (slug: string) => commitOperations(db, slug, [{ op: 'create', entity: 'menu', data: { slug, name: slug } }], human)
    await add('ete')
    await add('hiver')
    const draft = await proposeChangeset(db, 'Été', [{ op: 'activateMenu', menuId: 'ete' }], human)
    await commitOperations(db, 'Hiver', [{ op: 'activateMenu', menuId: 'hiver' }], human)
    await expect(publishChangeset(db, draft.id, human)).rejects.toThrow(/périmé/)
  })

  it('reste publiable si autre chose a changé, ou si la valeur est revenue à l’identique', async () => {
    const draft = await proposeChangeset(db, 'Prix', [
      update('la-margherita', { priceCents: 1200 }),
      { op: 'setPizzaIngredients', pizzaId: 'la-margherita', avant: ['Inédit'], apres: [] },
    ], human)
    await commitOperations(db, 'Boisson', [{ op: 'create', entity: 'drink', data: { name: 'Eau', priceCents: 100 } }], human)
    await commitOperations(db, 'Aller', [update('la-margherita', { priceCents: 1500 })], human)
    await commitOperations(db, 'Retour', [update('la-margherita', { priceCents: 1150 })], human)
    await publishChangeset(db, draft.id, human)
    expect((await status(draft.id))?.status).toBe('published')
  })

  it('un brouillon créé avant cette protection reste publiable', async () => {
    const draft = await proposeChangeset(db, 'Prix', [update('la-margherita', { priceCents: 1200 })], human)
    await db.update(schema.changesets).set({ base: null }).where(eq(schema.changesets.id, draft.id))
    await publishChangeset(db, draft.id, human)
    expect((await status(draft.id))?.status).toBe('published')
  })
})
