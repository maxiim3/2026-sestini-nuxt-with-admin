import { eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'
import * as schema from '../../server/database/schema'
import { loadRevisions } from '../../server/services/admin'
import { commitOperations, proposeChangeset, type Actor } from '../../server/services/operations'
import { freshDb, mcpClient, type TestDb } from './helpers/mcp'

const human: Actor = { type: 'user', id: null, label: 'Maxime', role: 'owner' }
const price = (id: string, priceCents: number) => ({ op: 'update', entity: 'pizza', id, data: { priceCents } })

let db: TestDb
beforeEach(async () => {
  db = await freshDb()
})

describe('site_overview', () => {
  it('donne contact, marque, changements récents, brouillons et droits owner en un appel (sans URL atelier)', async () => {
    const { changesetId } = await commitOperations(db, 'Prix Margherita', [price('la-margherita', 1200)], human)
    const draft = await proposeChangeset(db, 'Prix plus tard', [price('la-margherita', 1300)], human)
    const call = await mcpClient(db)
    const { data } = await call('site-overview')
    expect(data.brand.name).toBe('Mich Pizza')
    expect(data.contact.phone).toBeTruthy()
    expect(data.recentChanges[0]).toMatchObject({ changesetId, title: 'Prix Margherita', by: 'Maxime', revisions: 1 })
    expect(data.recentChanges).toHaveLength(1)
    expect(data.pendingDrafts).toEqual([expect.objectContaining({ changesetId: draft.id, title: 'Prix plus tard', by: 'Maxime' })])
    expect(data.access).toMatchObject({ label: 'owner', role: 'owner', canPublish: true })
    expect(data.urls.drafts).toBeUndefined()
  })
})

describe('historique', () => {
  it('filtre par id seul, par entité et id, et par changement', async () => {
    const first = await commitOperations(db, 'Un', [price('la-margherita', 1200)], human)
    await commitOperations(db, 'Deux', [{ op: 'setPizzaIngredients', pizzaId: 'la-margherita', avant: ['Basilic'], apres: [] }], human)
    await commitOperations(db, 'Trois', [{ op: 'setSetting', key: 'site.pitch', value: { title: 'Autre' } }], human)
    const [pizza] = await db.select().from(schema.pizzas).where(eq(schema.pizzas.slug, 'la-margherita'))

    const byId = await loadRevisions(db, { entityId: pizza!.id })
    expect(byId.map(r => r.entity).sort()).toEqual(['pizza', 'pizzaIngredients'])
    const both = await loadRevisions(db, { entity: 'pizza', entityId: pizza!.id })
    expect(both.map(r => r.entity)).toEqual(['pizza'])

    const call = await mcpClient(db)
    const byChange = await call('history', { changesetId: first.changesetId })
    expect(byChange.data.map((r: { message: string }) => r.message)).toEqual(['Un'])
  })

  it('rend les révisions les plus récentes en premier, même créées à la même milliseconde', async () => {
    await commitOperations(db, 'Suite', [1200, 1300, 1400].map(p => price('la-margherita', p)), human)
    const rows = await loadRevisions(db, { entity: 'pizza' })
    expect(rows.map(r => r.after?.priceCents)).toEqual([1400, 1300, 1200])
  })
})
