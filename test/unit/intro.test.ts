import { describe, expect, it } from 'vitest'
import {
  INTRO_DEFAULT_ENDS_AT,
  INTRO_DEFAULT_MAX_VIEWS,
  INTRO_STORAGE_KEY,
  isIntroExcludedPath,
  nextIntroRecord,
  parseIntroRecord,
  readIntroRecord,
  shouldPlayIntro,
  writeIntroRecord,
} from '../../shared/domain/intro'

describe('shared/domain/intro', () => {
  describe('shouldPlayIntro — bornes de dates', () => {
    it('joue le 2027-03-15 à 23:59:59+01:00 inclus', () => {
      expect(shouldPlayIntro({
        now: '2027-03-15T23:59:59+01:00',
        record: null,
        endsAt: INTRO_DEFAULT_ENDS_AT,
        maxViews: INTRO_DEFAULT_MAX_VIEWS,
      })).toBe(true)
    })

    it('ne joue plus le 2027-03-16 à 00:00:00+01:00', () => {
      expect(shouldPlayIntro({
        now: '2027-03-16T00:00:00+01:00',
        record: null,
        endsAt: INTRO_DEFAULT_ENDS_AT,
        maxViews: INTRO_DEFAULT_MAX_VIEWS,
      })).toBe(false)
    })

    it('respecte une date endsAt personnalisée', () => {
      expect(shouldPlayIntro({
        now: '2026-12-20T12:00:00+01:00',
        record: { views: 0 },
        endsAt: '2026-12-19T23:59:59+01:00',
      })).toBe(false)
    })

    it('renvoie false si now ou endsAt est invalide', () => {
      expect(shouldPlayIntro({ now: 'invalid-date', record: null })).toBe(false)
      expect(shouldPlayIntro({ now: '2026-12-20T12:00:00+01:00', record: null, endsAt: 'invalid-date' })).toBe(false)
    })
  })

  describe('shouldPlayIntro — compteur de vues (0..3)', () => {
    const now = '2026-12-20T18:00:00+01:00'

    it('joue pour null (1re visite) et views 0, 1, 2', () => {
      expect(shouldPlayIntro({ now, record: null })).toBe(true)
      expect(shouldPlayIntro({ now, record: { views: 0 } })).toBe(true)
      expect(shouldPlayIntro({ now, record: { views: 1 } })).toBe(true)
      expect(shouldPlayIntro({ now, record: { views: 2 } })).toBe(true)
    })

    it('ne joue plus à partir de views = 3', () => {
      expect(shouldPlayIntro({ now, record: { views: 3 } })).toBe(false)
      expect(shouldPlayIntro({ now, record: { views: 99 } })).toBe(false)
    })

    it('renvoie false pour des valeurs défensives invalides (NaN, négatif, décimal, undefined)', () => {
      expect(shouldPlayIntro({ now, record: undefined })).toBe(false)
      expect(shouldPlayIntro({ now, record: { views: Number.NaN } })).toBe(false)
      expect(shouldPlayIntro({ now, record: { views: -1 } })).toBe(false)
      expect(shouldPlayIntro({ now, record: { views: 1.5 } })).toBe(false)
      expect(shouldPlayIntro({ now, record: { views: Number.POSITIVE_INFINITY } })).toBe(false)
    })
  })

  describe('nextIntroRecord', () => {
    it('incrémente au début de lecture (event start)', () => {
      expect(nextIntroRecord(null, 'start')).toEqual({ views: 1 })
      expect(nextIntroRecord({ views: 0 }, 'start')).toEqual({ views: 1 })
      expect(nextIntroRecord({ views: 2 }, 'start')).toEqual({ views: 3 })
    })

    it('ne ré-incrémente pas sur skip ou dismiss', () => {
      expect(nextIntroRecord({ views: 1 }, 'skip')).toEqual({ views: 1 })
      expect(nextIntroRecord({ views: 2 }, 'dismiss')).toEqual({ views: 2 })
    })
  })

  describe('parseIntroRecord & storage défensif', () => {
    it('interprète null comme première visite valide', () => {
      expect(parseIntroRecord(null)).toEqual({ ok: true, record: null })
    })

    it('parse un JSON valide', () => {
      expect(parseIntroRecord('{"views":2}')).toEqual({ ok: true, record: { views: 2 } })
    })

    it('rejette JSON invalide, chaîne vide, NaN ou types incorrects', () => {
      expect(parseIntroRecord('')).toEqual({ ok: false, record: undefined })
      expect(parseIntroRecord('{invalid')).toEqual({ ok: false, record: undefined })
      expect(parseIntroRecord('[]')).toEqual({ ok: false, record: undefined })
      expect(parseIntroRecord('{}')).toEqual({ ok: false, record: undefined })
      expect(parseIntroRecord('{"views":"1"}')).toEqual({ ok: false, record: undefined })
      expect(parseIntroRecord('{"views":-1}')).toEqual({ ok: false, record: undefined })
      expect(parseIntroRecord('{"views":null}')).toEqual({ ok: false, record: undefined })
      expect(parseIntroRecord('{"views":1.2}')).toEqual({ ok: false, record: undefined })
    })

    it('ne joue pas quand localStorage est KO (exception getItem/setItem ou null)', () => {
      const brokenStorage = {
        getItem() {
          throw new Error('SecurityError')
        },
        setItem() {
          throw new Error('QuotaExceededError')
        },
      }
      const readRes = readIntroRecord(brokenStorage)
      expect(readRes).toEqual({ ok: false, record: undefined })
      expect(shouldPlayIntro({ now: '2026-12-20T18:00:00+01:00', record: readRes.record })).toBe(false)
      expect(readIntroRecord(null)).toEqual({ ok: false, record: undefined })
      expect(writeIntroRecord(brokenStorage, { views: 1 })).toBe(false)
      expect(writeIntroRecord(null, { views: 1 })).toBe(false)
    })

    it('lit et écrit correctement sur un storage mémoire', () => {
      const map = new Map<string, string>()
      const memoryStorage = {
        getItem: (key: string) => map.get(key) ?? null,
        setItem: (key: string, value: string) => {
          map.set(key, value)
        },
      }
      expect(readIntroRecord(memoryStorage)).toEqual({ ok: true, record: null })
      expect(writeIntroRecord(memoryStorage, { views: 1 })).toBe(true)
      expect(map.get(INTRO_STORAGE_KEY)).toBe('{"views":1}')
      expect(readIntroRecord(memoryStorage)).toEqual({ ok: true, record: { views: 1 } })
    })

    it('utilise la clé v2 et ignore l’ancienne clé v1 pour rejouer l’intro mise à jour', () => {
      expect(INTRO_STORAGE_KEY).toBe('mich:intro-rebrand:v2')
      const legacyStorage = {
        getItem: (key: string) => (key === 'mich:intro-rebrand:v1' ? '{"views":3}' : null),
      }
      expect(readIntroRecord(legacyStorage)).toEqual({ ok: true, record: null })
    })
  })

  describe('isIntroExcludedPath', () => {
    it('exclut /atelier et /print', () => {
      expect(isIntroExcludedPath('/atelier')).toBe(true)
      expect(isIntroExcludedPath('/atelier/carte')).toBe(true)
      expect(isIntroExcludedPath('/print')).toBe(true)
      expect(isIntroExcludedPath('/print/carte')).toBe(true)
      expect(isIntroExcludedPath('/')).toBe(false)
      expect(isIntroExcludedPath('/la-carte')).toBe(false)
      expect(isIntroExcludedPath('/en/menu')).toBe(false)
    })
  })
})
