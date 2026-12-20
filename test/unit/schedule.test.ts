import { describe, expect, it } from 'vitest'
import { addDays, diffDays, formatDayMonthFr, isoWeekday } from '../../shared/domain/dates'
import { activeClosure, activeSeason, nextOpening, resolveDay, type ScheduleData, tonight, typicalWeek } from '../../shared/domain/schedule'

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

  it('formate le jour et le mois en français (dont 1er du mois)', () => {
    expect(formatDayMonthFr('2027-01-01')).toBe('1er janvier')
    expect(formatDayMonthFr('2027-01-04')).toBe('4 janvier')
    expect(formatDayMonthFr('2026-08-15')).toBe('15 août')
  })

  it('calcule l’écart en jours', () => {
    expect(diffDays('2026-12-21', '2026-12-21')).toBe(0)
    expect(diffDays('2026-12-21', '2027-01-06')).toBe(16)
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

  it('couvre relativeLabel de J+0 à J+16 (format relatif jusqu’à J+6, date complète dès J+7)', () => {
    // 2026-10-19 est un lundi. Pour chaque delta d = 0..16, on ouvre uniquement le jour 2026-10-19 + d.
    const base = '2026-10-19'
    const expected: Record<number, string> = {
      0: 'Ce soir',
      1: 'Demain soir',
      2: 'Mercredi soir',
      3: 'Jeudi soir',
      4: 'Vendredi soir',
      5: 'Samedi soir',
      6: 'Dimanche soir',
      7: 'Lundi 26 octobre',
      8: 'Mardi 27 octobre',
      9: 'Mercredi 28 octobre',
      10: 'Jeudi 29 octobre',
      11: 'Vendredi 30 octobre',
      12: 'Samedi 31 octobre',
      13: 'Dimanche 1er novembre',
      14: 'Lundi 2 novembre',
      15: 'Mardi 3 novembre',
      16: 'Mercredi 4 novembre',
    }
    for (let delta = 0; delta <= 16; delta++) {
      const target = addDays(base, delta)
      const oneShot: ScheduleData = {
        locations: data.locations,
        seasons: [{ id: 'empty', name: 'Vide', startsOn: null, endsOn: null, priority: 0, isDefault: true, slots: [] }],
        exceptions: [{
          id: `open-${delta}`,
          kind: 'extra',
          startsOn: target,
          endsOn: target,
          locationId: 'pignan',
          opensAt: '18:00',
          closesAt: null,
          note: null,
        }],
      }
      const next = nextOpening(tonight(oneShot, new Date(`${base}T10:00:00Z`)))
      expect(next?.label, `delta=${delta}`).toBe(expected[delta])
    }
  })
})

describe('fermeture exceptionnelle (activeClosure)', () => {
  it('retourne null un jour ordinaire (ouvert ou jour de repos habituel)', () => {
    expect(activeClosure(tonight(data, new Date('2026-10-21T10:00:00Z')))).toBeNull() // mercredi ouvert
    expect(activeClosure(tonight(data, new Date('2026-10-20T10:00:00Z')))).toBeNull() // mardi repos habituel
    expect(activeClosure(tonight(data, new Date('2026-09-26T10:00:00Z')))).toBeNull() // exception relocated
  })

  it('gère un congé d’un seul jour (isSingleDay = true) et force la date complète sur nextOpening', () => {
    const singleDay: ScheduleData = {
      ...data,
      exceptions: [
        { id: 'ferie', kind: 'closed', startsOn: '2026-10-21', endsOn: '2026-10-21', locationId: null, opensAt: null, closesAt: null, note: 'Fermeture exceptionnelle' },
      ],
    }
    const state = tonight(singleDay, new Date('2026-10-21T10:00:00Z'))
    expect(activeClosure(state)).toEqual({
      startsOn: '2026-10-21',
      endsOn: '2026-10-21',
      note: 'Fermeture exceptionnelle',
      endsLabel: '21 octobre',
      isSingleDay: true,
      title: 'Fermé aujourd’hui',
    })
    // Même si la réouverture est dès le lendemain (J+1), on affiche la date complète pendant une fermeture
    expect(nextOpening(state)?.label).toBe('Jeudi 22 octobre')
  })

  it('gère un congé multi-jours > 7j, veille (dernier jour -> Fermé aujourd’hui) et jour de reprise', () => {
    // Vacances du 2026-12-21 au 2027-01-05, reprise mercredi 2027-01-06
    const midHoliday = tonight(data, new Date('2026-12-21T10:00:00Z'))
    expect(activeClosure(midHoliday)).toEqual({
      startsOn: '2026-12-21',
      endsOn: '2027-01-05',
      note: 'Congés',
      endsLabel: '5 janvier',
      isSingleDay: false,
      title: 'Fermé jusqu’au 5 janvier',
    })
    expect(nextOpening(midHoliday)?.label).toBe('Mercredi 6 janvier')

    // Veille de reprise / dernier jour du congé multi-jours (2027-01-05) :
    // endsOn === today -> title = « Fermé aujourd’hui », isSingleDay = false, réouverture J+1 en date complète
    const eve = tonight(data, new Date('2027-01-05T10:00:00Z'))
    expect(activeClosure(eve)).toEqual({
      startsOn: '2026-12-21',
      endsOn: '2027-01-05',
      note: 'Congés',
      endsLabel: '5 janvier',
      isSingleDay: false,
      title: 'Fermé aujourd’hui',
    })
    expect(nextOpening(eve)?.label).toBe('Mercredi 6 janvier')

    // Jour de reprise (2027-01-06) : plus de fermeture active, « Ce soir »
    const reopen = tonight(data, new Date('2027-01-06T10:00:00Z'))
    expect(activeClosure(reopen)).toBeNull()
    expect(nextOpening(reopen)?.label).toBe('Ce soir')
  })

  it('normalise une note blanche en null', () => {
    const blankNote: ScheduleData = {
      ...data,
      exceptions: [
        { id: 'blank', kind: 'closed', startsOn: '2026-10-21', endsOn: '2026-10-23', locationId: null, opensAt: null, closesAt: null, note: '   \t\n  ' },
      ],
    }
    const state = tonight(blankNote, new Date('2026-10-21T10:00:00Z'))
    expect(activeClosure(state)).toEqual({
      startsOn: '2026-10-21',
      endsOn: '2026-10-23',
      note: null,
      endsLabel: '23 octobre',
      isSingleDay: false,
      title: 'Fermé jusqu’au 23 octobre',
    })
  })

  it('formate le 1er du mois en « 1er <mois> » pour endsLabel, title et nextOpening', () => {
    const newYear: ScheduleData = {
      ...data,
      exceptions: [
        { id: 'ny', kind: 'closed', startsOn: '2025-12-28', endsOn: '2025-12-31', locationId: null, opensAt: null, closesAt: null, note: 'Fêtes de fin d’année' },
      ],
    }
    // 2026-01-01 est un jeudi (ouvert à Vic dans data)
    const state = tonight(newYear, new Date('2025-12-29T10:00:00Z'))
    expect(nextOpening(state)?.label).toBe('Jeudi 1er janvier')

    const endsOnFirst: ScheduleData = {
      ...data,
      exceptions: [
        { id: 'ny2', kind: 'closed', startsOn: '2025-12-28', endsOn: '2026-01-01', locationId: null, opensAt: null, closesAt: null, note: null },
      ],
    }
    expect(activeClosure(tonight(endsOnFirst, new Date('2025-12-29T10:00:00Z')))).toEqual({
      startsOn: '2025-12-28',
      endsOn: '2026-01-01',
      note: null,
      endsLabel: '1er janvier',
      isSingleDay: false,
      title: 'Fermé jusqu’au 1er janvier',
    })
    expect(activeClosure(tonight(endsOnFirst, new Date('2026-01-01T10:00:00Z')))).toEqual({
      startsOn: '2025-12-28',
      endsOn: '2026-01-01',
      note: null,
      endsLabel: '1er janvier',
      isSingleDay: false,
      title: 'Fermé aujourd’hui',
    })
  })
})
