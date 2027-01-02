import { beforeEach, describe, expect, it } from 'vitest'
import * as schema from '../../server/database/schema'
import { loadScheduleData } from '../../server/services/catalog'
import { loadChangesets, loadLastChange, reviewDraft } from '../../server/services/changesets'
import { commitOperations, proposeChangeset, type Actor } from '../../server/services/operations'
import { loadTonightControl, setTonight } from '../../server/services/tonight'
import { resolveDay } from '../../shared/domain/schedule'
import { freshDb, type TestDb } from './helpers/mcp'

const human: Actor = { type: 'user', id: null, label: 'Maxime', role: 'owner' }
const agent: Actor = { type: 'token', id: 't', label: 'IA', role: 'owner' }
const TODAY = '2026-10-21' // mercredi, jour de service
const NOW = new Date('2026-10-21T14:00:00Z')
let db: TestDb
beforeEach(async () => {
  db = await freshDb()
})
const day = async (date = TODAY) => resolveDay(await loadScheduleData(db), date)
const act = (action: 'close' | 'reopen', now = NOW) => setTonight(db, action, TODAY, human, now)
const exception = (data: Record<string, unknown>) => commitOperations(db, 'Exception', [{ op: 'create', entity: 'scheduleException', data }], human)

describe('fermer et rouvrir ce soir', () => {
  it('ferme aujourd’hui seulement, puis revient à l’identique', async () => {
    const before = await day()
    expect(await loadTonightControl(db, NOW)).toMatchObject({ action: 'close', city: before.location!.city })
    await act('close')
    expect((await day()).open).toBe(false)
    expect((await day('2026-10-22')).open).toBe(true)
    expect(await loadTonightControl(db, NOW)).toMatchObject({ action: 'reopen', closedUntil: null })
    await act('reopen')
    expect(await day()).toEqual(before)
  })

  it('met de côté puis rétablit un lieu ponctuel prévu le même jour', async () => {
    const [location] = await db.select().from(schema.locations)
    await exception({ kind: 'relocated', startsOn: TODAY, endsOn: TODAY, locationId: location!.id, opensAt: '19:00' })
    const before = await day()
    await act('close')
    expect((await day()).open).toBe(false)
    await act('reopen')
    expect(await day()).toEqual(before)
  })

  it('pendant des congés, rouvre ce soir seulement', async () => {
    await exception({ kind: 'closed', startsOn: TODAY, endsOn: '2026-10-28', note: 'Congés' })
    expect(await loadTonightControl(db, NOW)).toMatchObject({ action: 'reopen', closedUntil: '2026-10-28' })
    await act('reopen')
    expect((await day()).open).toBe(true)
    expect((await day('2026-10-22')).open).toBe(false)
    await act('close')
    expect((await day()).open).toBe(false)
  })

  it('rouvre aussi une fermeture saisie à la main', async () => {
    await exception({ kind: 'closed', startsOn: TODAY, endsOn: TODAY })
    await act('reopen')
    expect((await day()).open).toBe(true)
  })

  it('ne propose rien un jour sans service, ni une fois le service terminé', async () => {
    expect(await loadTonightControl(db, new Date('2026-10-19T14:00:00Z'))).toMatchObject({ status: 'closed-today', action: null })
    expect(await loadTonightControl(db, new Date('2026-10-21T21:30:00Z'))).toMatchObject({ status: 'closed-now', action: null })
  })

  it('refuse un écran resté ouvert depuis la veille, et un double appui', async () => {
    await expect(act('close', new Date('2026-10-22T08:00:00Z'))).rejects.toThrow(/date a changé/)
    await act('close')
    await expect(act('close')).rejects.toThrow(/déjà fermé/)
  })
})

describe('relecture des changements', () => {
  const price = (priceCents: number) => [{ op: 'update', entity: 'pizza', id: 'la-margherita', data: { priceCents } }]

  it('un humain voit l’avant/après et pourquoi son accord est nécessaire', async () => {
    await proposeChangeset(db, 'Société', [{ op: 'setSetting', key: 'site.contact', value: { company: 'EI Mich' } }], agent)
    const [draft] = await loadChangesets(db, 'draft')
    expect(draft).toMatchObject({ title: 'Société', changes: [] })
    const review = await reviewDraft(db, draft!.id, human)
    expect(review).toMatchObject({ blocked: null, needsConfirmation: [expect.stringMatching(/mentions légales/)] })
    expect(review.changes[0]!.fields).toEqual([{ label: 'company', before: expect.any(String), after: 'EI Mich' }])
  })

  it('un brouillon périmé ou devenu impossible n’empêche pas de voir les autres', async () => {
    const { created } = await commitOperations(db, 'Boisson', [{ op: 'create', entity: 'modalMessage', ref: '$m', data: { kind: 'info', title: 'Msg', body: 'x' } }], human)
    await proposeChangeset(db, 'Impossible', [{ op: 'update', entity: 'modalMessage', id: created.$m, data: { title: 'Y' } }], human)
    await proposeChangeset(db, 'Périmé', price(1200), human)
    await proposeChangeset(db, 'Bon', [{ op: 'setSetting', key: 'site.pitch', value: { title: 'Z' } }], human)
    await commitOperations(db, 'Entre-temps', [...price(1300), { op: 'delete', entity: 'modalMessage', id: created.$m }], human)
    const drafts: Record<string, string | null> = {}
    for (const d of await loadChangesets(db, 'draft')) drafts[d.title] = (await reviewDraft(db, d.id, human)).blocked
    expect(drafts).toEqual({ Impossible: expect.stringMatching(/introuvable/), Périmé: expect.stringMatching(/périmé/), Bon: null })
  })

  it('le dernier changement montre son avant/après et ce qui bloque son annulation', async () => {
    expect(await loadLastChange(db)).toBeNull()
    await commitOperations(db, 'Prix', price(1200), human)
    expect(await loadLastChange(db)).toMatchObject({ title: 'Prix', blocked: null, changes: [{ name: 'La Margherita' }] })
  })
})
