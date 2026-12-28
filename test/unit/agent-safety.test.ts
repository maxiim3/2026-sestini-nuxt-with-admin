import { eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'
import * as schema from '../../server/database/schema'
import { exportBackup, planImport, applyImport } from '../../server/services/backup'
import { applyOperations, commitOperations, proposeChangeset, type Actor } from '../../server/services/operations'
import { freshDb, mcpClient, type TestDb } from './helpers/mcp'

const human: Actor = { type: 'user', id: null, label: 'test', role: 'owner' }

let db: TestDb
beforeEach(async () => {
  db = await freshDb()
})

const setting = async (key: string) => (await db.select().from(schema.settings).where(eq(schema.settings.key, key)))[0]?.value as Record<string, unknown> | undefined
const pizza = async (slug: string) => (await db.select().from(schema.pizzas).where(eq(schema.pizzas.slug, slug)))[0]
const draftCount = async () => (await db.select().from(schema.changesets)).length

describe('réglages : aucune perte', () => {
  it('une modification partielle garde les autres champs', async () => {
    const before = await setting('site.contact')
    await commitOperations(db, 'Société', [{ op: 'setSetting', key: 'site.contact', value: { company: 'EI Mich' } }], human)
    expect(await setting('site.contact')).toEqual({ ...before, company: 'EI Mich' })
    expect(before?.phone).toBeTruthy()
  })

  it('refuse un réglage ou un champ inconnu, et une valeur invalide', async () => {
    const set = (key: string, value: unknown) => commitOperations(db, 'Test', [{ op: 'setSetting', key, value }], human)
    await expect(set('site.contcat', { phone: '0600000000' })).rejects.toThrow(/réglage inconnu/)
    await expect(set('site.contact', { telephone: '0600000000' })).rejects.toThrow(/telephone/)
    await expect(set('site.contact', { email: 'pas-un-mail' })).rejects.toThrow(/email/)
    await expect(set('site.contact', { siret: '123' })).rejects.toThrow(/siret/)
    await expect(set('site.brand', { name: ' ' })).rejects.toThrow(/name/)
    await expect(set('site.features', { reviews: 'oui' })).rejects.toThrow(/reviews/)
    await expect(set('site.contact', 'texte')).rejects.toThrow(/objet/)
    await expect(set('site.contact', null)).rejects.toThrow()
  })

  it('le formulaire peut renvoyer un ancien champ ou une ancienne valeur déjà en base', async () => {
    const legacy = { ...await setting('site.contact'), siret: 'en cours', fax: '04' }
    await db.update(schema.settings).set({ value: legacy }).where(eq(schema.settings.key, 'site.contact'))
    await commitOperations(db, 'Téléphone', [{ op: 'setSetting', key: 'site.contact', value: { ...legacy, phone: '06 11 22 33 44' } }], human)
    expect(await setting('site.contact')).toEqual({ ...legacy, phone: '06 11 22 33 44' })
  })

  it('restaurer une révision ou une sauvegarde remet la valeur exacte', async () => {
    const saved = await exportBackup(db)
    const before = await setting('site.contact')
    await db.update(schema.settings).set({ value: { ...before, fax: '04' } }).where(eq(schema.settings.key, 'site.contact'))
    await applyImport(db, planImport(await exportBackup(db), saved), 'Import', human)
    expect(await setting('site.contact')).toEqual(before)

    await applyOperations(db, [{ op: 'setSetting', key: 'site.pitch', value: { title: 'Autre' } }], human)
    const revisions = await db.select().from(schema.revisions).where(eq(schema.revisions.entityId, 'site.pitch'))
    await applyOperations(db, [{ op: 'restoreRevision', revisionId: revisions.at(-1)!.id }], human)
    expect((await setting('site.pitch'))?.title).toBe('La pizza au feu de bois')
  })

  it('annuler la création d’un réglage le retire', async () => {
    await db.delete(schema.settings).where(eq(schema.settings.key, 'site.pitch'))
    await applyOperations(db, [{ op: 'setSetting', key: 'site.pitch', value: { title: 'Neuf' } }], human)
    const [rev] = await db.select().from(schema.revisions).where(eq(schema.revisions.entityId, 'site.pitch'))
    await applyOperations(db, [{ op: 'restoreRevision', revisionId: rev!.id }], human)
    expect(await setting('site.pitch')).toBeUndefined()
  })
})

describe('upsert_pizza : aucune perte', () => {
  beforeEach(async () => {
    await db.update(schema.pizzas).set({ extraAllergens: ['sesame'], i18n: { en: { name: 'Daisy' }, es: { name: 'Margarita' } } }).where(eq(schema.pizzas.slug, 'la-margherita'))
  })

  it('les champs omis sont conservés', async () => {
    const call = await mcpClient(db)
    const before = (await exportBackup(db)).pizzas.find(p => p.slug === 'la-margherita')!
    const res = await call('upsert-pizza', { idOrSlug: 'la-margherita', name: 'La Margherita', baseKind: 'tomate', baseLabel: 'Sauce tomate', priceEuros: 12, avant: before.avant, i18n: { en: { name: 'Margherita' } }, publish: true })
    expect(res.ok, res.text).toBe(true)
    const after = (await exportBackup(db)).pizzas.find(p => p.slug === 'la-margherita')!
    expect(after).toMatchObject({ priceCents: 1200, extraAllergens: ['sesame'], avant: before.avant, apres: before.apres })
    expect(after.i18n).toEqual({ en: { name: 'Margherita' }, es: { name: 'Margarita' } })
  })

  it('un prix seul suffit pour modifier', async () => {
    const call = await mcpClient(db)
    const res = await call('upsert-pizza', { idOrSlug: 'la-margherita', priceEuros: 12, publish: true })
    expect(res.ok, res.text).toBe(true)
    expect(await pizza('la-margherita')).toMatchObject({ priceCents: 1200, name: 'La Margherita' })
  })

  it('get_menu et search_catalog distinguent les allergènes ajoutés à la main', async () => {
    const call = await mcpClient(db)
    const menu = await call('get-menu')
    const found = menu.data.sections.flatMap((s: { pizzas: { slug: string }[] }) => s.pizzas).find((p: { slug: string }) => p.slug === 'la-margherita')
    expect(found.extraAllergens).toEqual(['sesame'])
    expect(found.allergens).toContain('gluten')
    const search = await call('search-catalog', { kind: 'pizza', query: 'margherita' })
    expect(search.data[0].extraAllergens).toEqual(['sesame'])
  })

  it('une référence introuvable ne crée pas de pizza', async () => {
    const call = await mcpClient(db)
    const count = (await db.select().from(schema.pizzas)).length
    const res = await call('upsert-pizza', { idOrSlug: 'la-margarita', name: 'La Margherita', baseKind: 'tomate', baseLabel: 'Sauce tomate', priceEuros: 12, avant: [], publish: true })
    expect(res.ok).toBe(false)
    expect(res.text).toMatch(/introuvable.*la-margherita/s)
    expect(await db.select().from(schema.pizzas)).toHaveLength(count)
  })

  it('une création n’écrase pas une pizza du même nom', async () => {
    const call = await mcpClient(db)
    const res = await call('upsert-pizza', { name: 'La Margherita', baseKind: 'tomate', baseLabel: 'Sauce tomate', priceEuros: 30, avant: ['Basilic'], publish: true })
    expect(res.ok).toBe(false)
    expect(res.text).toMatch(/existe déjà/)
    expect((await pizza('la-margherita'))?.priceCents).toBe(1150)
  })
})

describe('entrées refusées', () => {
  const run = (op: unknown) => commitOperations(db, 'Test', [op], human)

  it('champs inconnus, dans les données comme dans l’opération', async () => {
    await expect(run({ op: 'update', entity: 'pizza', id: 'la-margherita', data: { price: 12 } })).rejects.toThrow(/price/)
    await expect(run({ op: 'create', entity: 'drink', data: { name: 'Eau', priceCents: 100, prix: 1 } })).rejects.toThrow(/prix/)
    await expect(run({ op: 'archive', entity: 'pizza', id: 'la-margherita', force: true })).rejects.toThrow(/force/)
    await expect(run({ op: 'update', entity: 'pizza', id: 'la-margherita', data: {} })).rejects.toThrow(/aucun champ/)
    expect((await pizza('la-margherita'))?.priceCents).toBe(1150)
  })

  it('champs inconnus au niveau d’un outil MCP', async () => {
    const call = await mcpClient(db)
    const res = await call('add-schedule-exception', { kind: 'closed', startsOn: '2027-01-04', endsOn: '2027-01-05', raison: 'x', publish: true })
    expect(res.ok).toBe(false)
    expect(res.text).toMatch(/raison/)
  })

  it('une fermeture qui finit avant de commencer, à la création comme à la modification', async () => {
    const data = { kind: 'closed', startsOn: '2027-01-10', endsOn: '2027-01-05' }
    await expect(run({ op: 'create', entity: 'scheduleException', data })).rejects.toThrow(/date de fin précède/)
    const { created } = await run({ op: 'create', entity: 'scheduleException', ref: '$f', data: { ...data, endsOn: '2027-01-12' } })
    await expect(run({ op: 'update', entity: 'scheduleException', id: created.$f, data: { endsOn: '2027-01-02' } })).rejects.toThrow(/date de fin précède/)
  })
})

describe('brouillons', () => {
  it('un brouillon impossible à publier est refusé dès sa création, sans rien laisser', async () => {
    for (const op of [
      { op: 'update', entity: 'pizza', id: 'la-margherita', data: { priceCents: 'douze' } },
      { op: 'update', entity: 'pizza', id: 'inexistante', data: { priceCents: 1200 } },
      { op: 'create', entity: 'scheduleException', data: { kind: 'closed', startsOn: '2027-01-10', endsOn: '2027-01-05' } },
    ]) await expect(proposeChangeset(db, 'Test', [op], human)).rejects.toThrow(/Opération 1/)
    expect(await draftCount()).toBe(0)
  })

  it('valider un brouillon n’écrit rien d’autre que le brouillon', async () => {
    const before = await exportBackup(db, new Date(0))
    await proposeChangeset(db, 'Test', [
      { op: 'create', entity: 'pizza', ref: '$p', data: { slug: 'la-test', name: 'La Test', baseKind: 'tomate', baseLabel: 'Tomate', priceCents: 1000 } },
      { op: 'setPizzaIngredients', pizzaId: '$p', avant: ['Ingrédient inédit'], apres: [] },
    ], human)
    expect(await exportBackup(db, new Date(0))).toEqual(before)
    expect(await db.select().from(schema.revisions)).toHaveLength(0)
    expect(await draftCount()).toBe(1)
  })

  it('une publication directe en échec ne laisse pas de brouillon fantôme', async () => {
    await expect(commitOperations(db, 'Test', [{ op: 'update', entity: 'pizza', id: 'inexistante', data: { priceCents: 1 } }], human)).rejects.toThrow()
    expect(await draftCount()).toBe(0)
  })
})
