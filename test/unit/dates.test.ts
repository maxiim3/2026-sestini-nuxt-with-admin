import { describe, expect, it } from 'vitest'
import {
  addDays,
  formatParis,
  formatParisDate,
  formatParisDateTime,
  isoDateInParis,
  isoToParisInput,
  isoWeekday,
  parisDay,
  parisInputToIso,
  parseParisTimestamp,
  timeInParis,
} from '../../shared/domain/dates'

const toIso = (value: string) => new Date(parseParisTimestamp(value)).toISOString()
const HOUR = 3_600_000

describe('horloge Europe/Paris', () => {
  describe('heure de Paris → UTC', () => {
    it.each([
      ['hiver', '2026-12-24T18:30', '2026-12-24T17:30:00.000Z'],
      ['été', '2026-07-14T18:30', '2026-07-14T16:30:00.000Z'],
      ['mars, avant le saut', '2026-03-29T01:59', '2026-03-29T00:59:00.000Z'],
      ['mars, heure sautée décalée à 03:30', '2026-03-29T02:30', '2026-03-29T01:30:00.000Z'],
      ['mars, après le saut', '2026-03-29T03:00', '2026-03-29T01:00:00.000Z'],
      ['octobre, avant l\'heure doublée', '2026-10-25T01:59', '2026-10-24T23:59:00.000Z'],
      ['octobre, heure doublée = heure d\'hiver', '2026-10-25T02:30', '2026-10-25T01:30:00.000Z'],
      ['octobre, après l\'heure doublée', '2026-10-25T03:00', '2026-10-25T02:00:00.000Z'],
      ['minuit le jour du saut de mars', '2026-03-29T00:00', '2026-03-28T23:00:00.000Z'],
      ['minuit le lendemain du saut de mars', '2026-03-30T00:00', '2026-03-29T22:00:00.000Z'],
      ['minuit le jour du recul d\'octobre', '2026-10-25T00:00', '2026-10-24T22:00:00.000Z'],
      ['minuit le lendemain du recul d\'octobre', '2026-10-26T00:00', '2026-10-25T23:00:00.000Z'],
    ])('%s', (_, local, iso) => {
      expect(toIso(local)).toBe(iso)
      expect(parisInputToIso(local)).toBe(iso)
    })

    it('lit une chaîne naïve à l\'heure de Paris, avec ou sans heure et secondes', () => {
      expect(toIso('2026-12-24')).toBe('2026-12-23T23:00:00.000Z')
      expect(toIso(' 2026-12-24 18:30:15 ')).toBe('2026-12-24T17:30:15.000Z')
      expect(toIso('2026-12-24T18:30:15.250')).toBe('2026-12-24T17:30:15.000Z')
    })

    it('respecte un décalage explicite, y compris dans l\'heure doublée', () => {
      expect(toIso('2026-10-25T02:30:00+02:00')).toBe('2026-10-25T00:30:00.000Z')
      expect(toIso('2026-10-25T02:30:00+0100')).toBe('2026-10-25T01:30:00.000Z')
      expect(toIso('2026-07-14T18:30:00Z')).toBe('2026-07-14T18:30:00.000Z')
    })

    it('lit 24:00 comme la fin du jour, soit minuit le lendemain', () => {
      expect(toIso('2026-12-20T24:00')).toBe('2026-12-20T23:00:00.000Z')
      expect(toIso('2026-12-31T24:00:00')).toBe('2026-12-31T23:00:00.000Z')
      expect(toIso('2026-03-29T24:00')).toBe('2026-03-29T22:00:00.000Z')
      expect(toIso('2026-10-25T24:00')).toBe('2026-10-25T23:00:00.000Z')
      expect(toIso('2026-12-20T24:00:00+01:00')).toBe('2026-12-20T23:00:00.000Z')
    })

    it('refuse une chaîne illisible ou une date impossible', () => {
      for (const value of ['', 'demain', 'Dec 24, 2026', '2026-02-31', '2026-02-31T24:00', '2026-13-01', '2026-12-24T24:01', '2026-12-24T25:00']) {
        expect(parseParisTimestamp(value), value).toBeNaN()
        expect(parisInputToIso(value), value).toBeNull()
      }
    })
  })

  describe('champ datetime-local', () => {
    it('affiche l\'heure de Paris et rend une chaîne vide sans date', () => {
      expect(isoToParisInput('2026-03-29T00:59:00Z')).toBe('2026-03-29T01:59')
      expect(isoToParisInput('2026-03-29T01:00:00Z')).toBe('2026-03-29T03:00')
      expect(isoToParisInput('2026-10-25T00:30:00Z')).toBe('2026-10-25T02:30')
      expect(isoToParisInput('2026-10-25T01:30:00Z')).toBe('2026-10-25T02:30')
      expect(isoToParisInput(null)).toBe('')
      expect(isoToParisInput('')).toBe('')
    })

    it('garde les secondes d\'une clôture à 23:59:59', () => {
      const local = isoToParisInput('2026-12-20T23:59:59+01:00')
      expect(local).toBe('2026-12-20T23:59:59')
      expect(parisInputToIso(local)).toBe('2026-12-20T22:59:59.000Z')
    })

    it('fait un aller-retour exact à chaque heure de deux années, sauf la première heure doublée', () => {
      const changed: string[] = []
      for (let ms = Date.UTC(2026, 0, 1); ms < Date.UTC(2028, 0, 1); ms += HOUR) {
        const iso = new Date(ms).toISOString()
        const local = isoToParisInput(iso)
        const back = parisInputToIso(local)
        // Ce que lit le gérant ne change jamais
        if (isoToParisInput(back) !== local) throw new Error(`${iso} : ${local} → ${back}`)
        if (back !== iso) changed.push(iso)
      }
      expect(changed).toEqual(['2026-10-25T00:00:00.000Z', '2027-10-31T00:00:00.000Z'])
    })
  })

  describe('jour et heure courants', () => {
    it.each([
      ['hiver', '2026-12-31T22:59:59Z', '2026-12-31', '23:59', '2026-12-31T23:00:00Z', '2027-01-01'],
      ['été', '2026-07-13T21:59:59Z', '2026-07-13', '23:59', '2026-07-13T22:00:00Z', '2026-07-14'],
      ['fin du jour de mars (23 h)', '2026-03-29T21:59:59Z', '2026-03-29', '23:59', '2026-03-29T22:00:00Z', '2026-03-30'],
      ['fin du jour d\'octobre (25 h)', '2026-10-25T22:59:59Z', '2026-10-25', '23:59', '2026-10-25T23:00:00Z', '2026-10-26'],
    ])('change de jour à minuit de Paris : %s', (_, before, day, time, midnight, nextDay) => {
      expect(isoDateInParis(new Date(before))).toBe(day)
      expect(timeInParis(new Date(before))).toBe(time)
      expect(isoDateInParis(new Date(midnight))).toBe(nextDay)
      expect(timeInParis(new Date(midnight))).toBe('00:00')
      expect(addDays(day, 1)).toBe(nextDay)
    })

    it('change de semaine le dimanche à minuit de Paris, même un jour de changement d\'heure', () => {
      const weekday = (iso: string) => isoWeekday(isoDateInParis(new Date(iso)))
      expect([weekday('2026-03-29T21:59:59Z'), weekday('2026-03-29T22:00:00Z')]).toEqual([7, 1])
      expect([weekday('2026-10-25T22:59:59Z'), weekday('2026-10-25T23:00:00Z')]).toEqual([7, 1])
    })
  })

  it('donne le jour de Paris d\'un horodatage et garde une date seule', () => {
    expect(parisDay('2026-08-09T22:00:00.000Z')).toBe('2026-08-10')
    expect(parisDay('2026-08-10T00:00:00+02:00')).toBe('2026-08-10')
    expect(parisDay('2026-12-09T22:59:59Z')).toBe('2026-12-09')
    expect(parisDay('2026-08-10')).toBe('2026-08-10')
  })

  describe('formatage français', () => {
    it('formate le jour et l\'heure de Paris, chaîne naïve ou avec décalage', () => {
      expect(formatParisDate('2026-12-20T23:30:00Z')).toBe('21 décembre 2026')
      expect(formatParisDate('2026-12-20T23:59:59')).toBe('20 décembre 2026')
      expect(formatParisDateTime('2026-03-29T01:00:00Z')).toBe('29 mars 2026 à 03:00')
      expect(formatParisDateTime('2026-10-25T01:00:00Z')).toBe('25 octobre 2026 à 02:00')
    })

    it('accepte un instant et des options', () => {
      expect(formatParis(new Date('2026-10-25T23:00:00Z'), { weekday: 'long', day: 'numeric' })).toBe('lundi 26')
    })
  })
})
