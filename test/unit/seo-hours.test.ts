import { eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it } from 'vitest'
import { locations, scheduleSlots, seasons } from '../../server/database/schema'
import { loadPublicSnapshot } from '../../server/services/catalog'
import { commitOperations } from '../../server/services/operations'
import { llmsTxt, restaurantJsonLd } from '../../server/services/seo'
import { freshDb, type TestDb } from './helpers/mcp'

const URL = 'https://exemple.test'
const ACTOR = { type: 'user' as const, id: null, label: 'Maxime' }
/** Semaine type du jeu d'essai : mar. Villeneuve, mer. Pignan, jeu. Vic, ven. Pignan, sam. Villeneuve */
const MARDI = new Date('2026-10-20T10:00:00Z')

interface Hours { dayOfWeek?: string, opens: string, closes?: string, validFrom?: string, validThrough?: string, description?: string }
interface Place { '@id': string, '@type': unknown, 'address'?: { addressLocality: string }, 'openingHoursSpecification'?: Hours[], 'specialOpeningHoursSpecification'?: Hours[] }

let db: TestDb
beforeEach(async () => {
  db = await freshDb()
})

const publish = (entity: string, data: Record<string, unknown>) => commitOperations(db, 'Essai', [{ op: 'create', entity, data }], ACTOR)
const exception = (data: Record<string, unknown>) => publish('scheduleException', data)
const placeId = async (city: string) => (await db.select().from(locations)).find(l => l.city === city)!.id

async function places(now = MARDI) {
  const graph = restaurantJsonLd(await loadPublicSnapshot(db, now), URL)['@graph'] as unknown as Place[]
  const restaurants = graph.filter(n => n['@type'] === 'Restaurant')
  const at = (city: string) => restaurants.find(r => r.address!.addressLocality === city)!
  return { org: graph[0]!, pignan: at('Pignan'), vic: at('Vic-la-Gardiole'), villeneuve: at('Villeneuve-lès-Maguelone'), at, restaurants }
}
const special = (place: Place) => (place.specialOpeningHoursSpecification ?? []).map(({ opens, closes, validFrom, validThrough }) => ({ opens, closes, validFrom, validThrough }))
const closed = (validFrom: string, validThrough = validFrom) => ({ opens: '00:00', closes: '00:00', validFrom, validThrough })
const open = (day: string, opens = '18:00') => ({ opens, closes: undefined, validFrom: day, validThrough: day })

describe('horaires exceptionnels dans le JSON-LD', () => {
  it('sans exception : semaine type seule, pour l’entreprise comme pour chaque lieu', async () => {
    const { org, pignan, restaurants } = await places()
    for (const place of [org, ...restaurants]) expect(place).not.toHaveProperty('specialOpeningHoursSpecification')
    expect(org.openingHoursSpecification).toHaveLength(5)
    expect(pignan.openingHoursSpecification!.map(h => h.dayOfWeek)).toEqual(['https://schema.org/Wednesday', 'https://schema.org/Friday'])
  })

  it('publie une fermeture partout, sous les deux propriétés, avec sa note', async () => {
    await exception({ kind: 'closed', startsOn: '2026-10-20', endsOn: '2026-10-28', note: 'Congés' })
    const { org, restaurants } = await places()
    for (const place of [org, ...restaurants]) {
      expect(special(place)).toEqual([closed('2026-10-20', '2026-10-28')])
      expect(place.specialOpeningHoursSpecification![0]!.description).toBe('Congés')
      expect(place.openingHoursSpecification).toContainEqual(place.specialOpeningHoursSpecification![0])
    }
  })

  it('annonce la vraie date de fin d’une fermeture plus longue que les 14 jours publiés', async () => {
    await exception({ kind: 'closed', startsOn: '2026-11-01', endsOn: '2026-12-15' })
    expect(special((await places()).vic)).toEqual([closed('2026-11-01', '2026-12-15')])
  })

  it('annonce un service en plus au-delà des 14 jours, pendant une longue fermeture', async () => {
    await publish('location', { slug: 'laverune-mairie', name: 'Place de la Mairie', address: '1 place de la Mairie', city: 'Lavérune', zip: '34880', lat: 43.585, lng: 3.805 })
    await exception({ kind: 'closed', startsOn: '2026-10-20', endsOn: '2026-12-15' })
    await exception({ kind: 'extra', startsOn: '2026-11-20', endsOn: '2026-11-20', locationId: await placeId('Lavérune'), opensAt: '17:00' })
    const seen = await places()
    const periods = [closed('2026-10-20', '2026-11-19'), open('2026-11-20', '17:00'), closed('2026-11-21', '2026-12-15')]
    expect(special(seen.org)).toEqual(periods)
    expect(special(seen.at('Lavérune'))).toEqual(periods)
    expect(special(seen.pignan)).toEqual([closed('2026-10-20', '2026-11-19'), closed('2026-11-20'), closed('2026-11-21', '2026-12-15')])
  })

  it('suit une fermeture qui en prolonge une autre jusqu’à sa propre fin', async () => {
    await exception({ kind: 'closed', startsOn: '2026-10-20', endsOn: '2026-11-15' })
    await exception({ kind: 'closed', startsOn: '2026-11-10', endsOn: '2026-12-15' })
    await exception({ kind: 'extra', startsOn: '2026-12-01', endsOn: '2026-12-01', locationId: await placeId('Pignan'), opensAt: '17:00' })
    expect(special((await places()).org)).toEqual([
      closed('2026-10-20', '2026-11-09'), closed('2026-11-10', '2026-11-30'), open('2026-12-01', '17:00'), closed('2026-12-02', '2026-12-15'),
    ])
  })

  it('n’annonce une fermeture qu’une fois dans les 14 jours', async () => {
    await exception({ kind: 'closed', startsOn: '2026-11-03', endsOn: '2026-11-04' })
    expect(special((await places()).org)).toEqual([])
    expect(special((await places(new Date('2026-10-21T10:00:00Z'))).org)).toEqual([closed('2026-11-03', '2026-11-04')])
  })

  it('« fermé ce soir » vaut jusqu’à minuit, heure de Paris', async () => {
    await exception({ kind: 'closed', startsOn: '2026-10-20', endsOn: '2026-10-20' })
    // 23:59 puis 00:00 à Paris (UTC+2)
    expect(special((await places(new Date('2026-10-20T21:59:00Z'))).villeneuve)).toEqual([closed('2026-10-20')])
    expect(special((await places(new Date('2026-10-20T22:00:00Z'))).villeneuve)).toEqual([])
  })

  it('une réouverture coupe la fermeture en deux', async () => {
    const pignan = await placeId('Pignan')
    await exception({ kind: 'closed', startsOn: '2026-10-20', endsOn: '2026-10-25' })
    await exception({ kind: 'extra', startsOn: '2026-10-22', endsOn: '2026-10-22', locationId: pignan })
    const seen = await places()
    expect(special(seen.org)).toEqual([closed('2026-10-20', '2026-10-21'), closed('2026-10-23', '2026-10-25')])
    expect(special(seen.pignan)).toEqual([closed('2026-10-20', '2026-10-21'), open('2026-10-22'), closed('2026-10-23', '2026-10-25')])
    expect(special(seen.vic)).toEqual([closed('2026-10-20', '2026-10-21'), closed('2026-10-22'), closed('2026-10-23', '2026-10-25')])
  })

  it('horaires spéciaux : seul le lieu du jour change, sans heure de fermeture', async () => {
    await exception({ kind: 'hours', startsOn: '2026-10-21', endsOn: '2026-10-21', opensAt: '19:30', closesAt: '21:00' })
    const seen = await places()
    expect(special(seen.org)).toEqual([open('2026-10-21', '19:30')])
    expect(special(seen.pignan)).toEqual([open('2026-10-21', '19:30')])
    expect(special(seen.vic)).toEqual([])
    expect(JSON.stringify(seen)).not.toContain('21:00')
  })

  it('camion déplacé : fermé au lieu habituel, ouvert à l’autre', async () => {
    await exception({ kind: 'relocated', startsOn: '2026-10-21', endsOn: '2026-10-21', locationId: await placeId('Vic-la-Gardiole') })
    const seen = await places()
    expect(special(seen.pignan)).toEqual([closed('2026-10-21')])
    expect(special(seen.vic)).toEqual([open('2026-10-21')])
    expect(special(seen.org)).toEqual([])
  })

  it('service en plus dans un lieu ponctuel : une fiche datée, sans page dédiée', async () => {
    await publish('location', { slug: 'laverune-mairie', name: 'Place de la Mairie', address: '1 place de la Mairie', city: 'Lavérune', zip: '34880', lat: 43.585, lng: 3.805 })
    await exception({ kind: 'extra', startsOn: '2026-10-25', endsOn: '2026-10-25', locationId: await placeId('Lavérune'), opensAt: '17:00' })
    const seen = await places()
    const once = seen.at('Lavérune')
    expect(once).toMatchObject({ '@id': `${URL}/nous-trouver#laverune-mairie`, 'url': `${URL}/nous-trouver` })
    expect(once.openingHoursSpecification).toEqual(once.specialOpeningHoursSpecification)
    expect(special(once)).toEqual([open('2026-10-25', '17:00')])
    expect(special(seen.org)).toEqual([open('2026-10-25', '17:00')])
    expect(special(seen.pignan)).toEqual([])
    expect((await places(new Date('2026-10-26T10:00:00Z'))).at('Lavérune')).toBeUndefined()
  })

  it('un lieu régulier de la prochaine saison n’est pas un lieu ponctuel', async () => {
    await publish('location', { slug: 'laverune-mairie', name: 'Place de la Mairie', address: '1 place de la Mairie', city: 'Lavérune', zip: '34880', lat: 43.585, lng: 3.805 })
    const laverune = await placeId('Lavérune')
    await publish('season', { slug: 'hiver', name: 'Hiver', startsOn: '2026-10-26', endsOn: '2027-03-01', priority: 10 })
    const [season] = await db.select().from(seasons).where(eq(seasons.slug, 'hiver'))
    await db.insert(scheduleSlots).values({ seasonId: season!.id, weekday: 1, locationId: laverune, opensAt: '18:00' })
    await exception({ kind: 'hours', startsOn: '2026-10-26', endsOn: '2026-10-26', opensAt: '19:00' })
    const before = await places()
    expect(before.at('Lavérune')).toBeUndefined()
    expect(special(before.org)).toContainEqual(open('2026-10-26', '19:00'))
    expect((await places(new Date('2026-10-26T10:00:00Z'))).at('Lavérune')['@id']).toBe(`${URL}/laverune#restaurant`)

    await exception({ kind: 'extra', startsOn: '2026-10-22', endsOn: '2026-10-22', locationId: laverune })
    expect((await places()).at('Lavérune')['@id']).toBe(`${URL}/nous-trouver#laverune-mairie`)
  })
})

describe('date de mise à jour de llms.txt', () => {
  it('est celle de la dernière publication, jamais celle de la requête', async () => {
    const before = llmsTxt(await loadPublicSnapshot(db, MARDI), URL)
    expect(before).not.toContain('Last-Updated')
    await exception({ kind: 'closed', startsOn: '2026-10-20', endsOn: '2026-10-20' })
    const snap = await loadPublicSnapshot(db, MARDI)
    expect(llmsTxt({ ...snap, publishedAt: '2026-10-19T22:30:00.000Z' }, URL)).toContain('Last-Updated: 2026-10-20')
    expect(Date.now() - Date.parse(snap.publishedAt!)).toBeLessThan(60_000)
  })
})
