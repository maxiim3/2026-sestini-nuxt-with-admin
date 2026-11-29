import { describe, expect, it } from 'vitest'
import { isoWeekday } from '../../shared/domain/dates'
import { activeSeason, nextOpening, resolveDay, type ScheduleData, tonight, typicalWeek } from '../../shared/domain/schedule'

const loc = (id: string) => ({ id, slug: id, name: id, address: '', city: id, zip: '34000', lat: 0, lng: 0 })

const data: ScheduleData = {
  locations: [loc('pignan'), { ...loc('vic'), city: 'Vic La Gardiole' }, loc('villeneuve'), loc('centre')],
  seasons: [
    {
      id: 'hors-saison',
      name: 'Hors saison',
      startsOn: null,
      endsOn: null,
      priority: 0,
      isDefault: true,
      slots: [
        { weekday: 3, locationId: 'pignan', opensAt: '18:00', closesAt: '21:00' },
        { weekday: 4, locationId: 'vic', opensAt: '18:00', closesAt: '21:00' },
        { weekday: 6, locationId: 'villeneuve', opensAt: '18:00', closesAt: '22:00' },
      ],
    },
    {
      id: 'ete',
      name: 'Été',
      startsOn: '2026-07-01',
      endsOn: '2026-08-15',
      priority: 10,
      isDefault: false,
      slots: [{ weekday: 1, locationId: 'pignan', opensAt: '18:00', closesAt: '21:00' }],
    },
  ],
  exceptions: [
    { id: 'event', kind: 'relocated', startsOn: '2026-09-26', endsOn: '2026-09-26', locationId: 'centre', opensAt: null, closesAt: null, note: 'Événement' },
    { id: 'vacances', kind: 'closed', startsOn: '2026-12-21', endsOn: '2027-01-05', locationId: null, opensAt: null, closesAt: null, note: 'Congés' },
  ],
}

describe('dates', () => {
  it('calcule le jour ISO', () => {
    expect(isoWeekday('2026-10-19')).toBe(1) // lundi
    expect(isoWeekday('2026-10-25')).toBe(7) // dimanche
  })
})

describe('planning', () => {
  it('prend la saison datée la plus prioritaire, sinon la saison par défaut', () => {
    expect(activeSeason(data.seasons, '2026-07-14')?.id).toBe('ete')
    expect(activeSeason(data.seasons, '2026-10-21')?.id).toBe('hors-saison')
  })

  it('résout un jour ordinaire', () => {
    const day = resolveDay(data, '2026-10-21') // mercredi
    expect(day.open).toBe(true)
    expect(day.location?.id).toBe('pignan')
    expect(day.opensAt).toBe('18:00')
  })

  it('un jour sans créneau est fermé', () => {
    expect(resolveDay(data, '2026-10-20').open).toBe(false) // mardi
  })

  it('applique un changement de lieu ponctuel', () => {
    const day = resolveDay(data, '2026-09-26') // samedi
    expect(day.location?.id).toBe('centre')
    expect(day.opensAt).toBe('18:00')
    expect(day.exception?.id).toBe('event')
  })

  it('applique une fermeture sur une période', () => {
    expect(resolveDay(data, '2026-12-23').open).toBe(false)
    expect(resolveDay(data, '2027-01-06').open).toBe(true) // mercredi après les congés
  })
})

describe('ce soir', () => {
  it('ouvre plus tard dans la journée', () => {
    const t = tonight(data, new Date('2026-10-21T10:00:00Z'))
    expect(t.status).toBe('opens-later')
  })

  it('est ouvert à 19h heure de Paris', () => {
    const t = tonight(data, new Date('2026-10-21T17:00:00Z'))
    expect(t.status).toBe('open-now')
  })

  it('donne le prochain jour d’ouverture quand on est fermé', () => {
    const t = tonight(data, new Date('2026-10-20T17:00:00Z'))
    expect(t.status).toBe('closed-today')
    expect(t.next?.date).toBe('2026-10-21')
  })
})

describe('semaine type', () => {
  it('reste intacte pendant une semaine complète de fermeture exceptionnelle', () => {
    const week = typicalWeek(data, '2026-12-23') // en plein congés
    expect(week.days.map(d => [d.dayName, d.location.id, d.openingLabel])).toEqual([
      ['mercredi', 'pignan', '18h'],
      ['jeudi', 'vic', '18h'],
      ['samedi', 'villeneuve', '18h'],
    ])
    expect(week.closedWeekdays).toEqual([1, 2, 5, 7])
  })

  it('regroupe les jours par emplacement ou par commune', () => {
    const halles = { ...loc('halles'), city: 'pignan' } // 2e emplacement dans la même commune
    const withFriday: ScheduleData = {
      ...data,
      locations: [...data.locations, halles],
      seasons: data.seasons.map(s => (s.isDefault ? { ...s, slots: [...s.slots, { weekday: 5 as const, locationId: 'halles', opensAt: '18:30', closesAt: null }] } : s)),
    }
    const week = typicalWeek(withFriday, '2026-10-21')
    expect(week.byLocation.map(g => [g.location.id, g.days.map(d => d.dayName)])).toEqual([
      ['pignan', ['mercredi']],
      ['vic', ['jeudi']],
      ['halles', ['vendredi']],
      ['villeneuve', ['samedi']],
    ])
    expect(week.byCity.map(g => [g.citySlug, g.days.map(d => d.dayName)])).toEqual([
      ['pignan', ['mercredi', 'vendredi']],
      ['vic-la-gardiole', ['jeudi']],
      ['villeneuve', ['samedi']],
    ])
  })
})

describe('prochaine ouverture', () => {
  it('bascule sur le jour suivant après la coupure par défaut de 22h à Paris (closesAt null)', () => {
    // Jeudi à Vic sans heure de fermeture explicite → encore ouvert à 21h30, bascule après 22h00
    const withoutClose: ScheduleData = {
      ...data,
      seasons: data.seasons.map(s => (s.isDefault
        ? { ...s, slots: s.slots.map(sl => (sl.weekday === 4 ? { ...sl, closesAt: null } : sl)) }
        : s)),
    }
    const before = nextOpening(tonight(withoutClose, new Date('2026-10-22T19:30:00Z'))) // jeudi 21h30 Paris
    expect(before?.date).toBe('2026-10-22')
    expect(before?.location.id).toBe('vic')
    expect(before?.isTonight).toBe(true)

    const after = nextOpening(tonight(withoutClose, new Date('2026-10-22T20:30:00Z'))) // jeudi 22h30 Paris
    expect(after?.date).toBe('2026-10-24')
    expect(after?.location.id).toBe('villeneuve')
    expect(after?.isTonight).toBe(false)
  })

  it('annonce « Ce soir », « Demain soir » ou « <Jour> soir »', () => {
    const at = (iso: string) => nextOpening(tonight(data, new Date(iso)))?.label
    expect(at('2026-10-21T10:00:00Z')).toBe('Ce soir') // mercredi matin
    expect(at('2026-10-21T20:30:00Z')).toBe('Demain soir') // mercredi après le service → jeudi
    expect(at('2026-10-22T20:30:00Z')).toBe('Samedi soir') // jeudi après le service → samedi
  })

  it('donne la commune officielle, son slug et l’heure d’ouverture seule', () => {
    const next = nextOpening(tonight(data, new Date('2026-10-21T20:30:00Z'))) // → jeudi à Vic
    expect(next).toMatchObject({ city: 'Vic-la-Gardiole', citySlug: 'vic-la-gardiole', openingLabel: '18h' })
    expect(next).not.toHaveProperty('closesAt')

    const jeudi = typicalWeek(data, '2026-10-21').days.find(d => d.weekday === 4)
    expect(jeudi).toMatchObject({ city: 'Vic-la-Gardiole', citySlug: 'vic-la-gardiole', openingLabel: '18h' })
    expect(jeudi).not.toHaveProperty('closesAt')
  })
})
