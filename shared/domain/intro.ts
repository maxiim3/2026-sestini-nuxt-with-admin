export const INTRO_STORAGE_KEY = 'mich:intro-rebrand:v1'
export const INTRO_SESSION_KEY = 'mich:intro:session'
export const INTRO_DEFAULT_MAX_VIEWS = 3
export const INTRO_DEFAULT_ENDS_AT = '2027-02-07T23:59:59+01:00'

export interface IntroRecord {
  views: number
}

export type IntroRecordEvent = 'start' | 'skip' | 'dismiss'

export type IntroRecordReadResult
  = | { ok: true, record: IntroRecord | null }
    | { ok: false, record: undefined }

export interface ShouldPlayIntroOptions {
  now: Date | string | number
  record: IntroRecord | null | undefined
  endsAt?: Date | string | number
  maxViews?: number
}

export type StorageReader = Pick<Storage, 'getItem'>
export type StorageWriter = Pick<Storage, 'setItem'>

function toTimestamp(value: Date | string | number): number {
  if (typeof value === 'number') return value
  if (value instanceof Date) return value.getTime()
  return Date.parse(value)
}

function isValidViews(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0
}

/**
 * Parse défensivement la valeur brute stockée dans localStorage.
 * - `null` (clé absente) => 1re visite valide (`{ ok: true, record: null }`).
 * - JSON invalide, structure inattendue, `views` NaN/négatif/non-entier => `{ ok: false, record: undefined }`.
 */
export function parseIntroRecord(raw: string | null): IntroRecordReadResult {
  if (raw === null) {
    return { ok: true, record: null }
  }
  if (raw.trim() === '') {
    return { ok: false, record: undefined }
  }
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, record: undefined }
    }
    const views = (parsed as { views?: unknown }).views
    if (!isValidViews(views)) {
      return { ok: false, record: undefined }
    }
    return { ok: true, record: { views } }
  }
  catch {
    return { ok: false, record: undefined }
  }
}

/**
 * Lit l'état persisté depuis localStorage de façon défensive.
 * Si le stockage est absent ou lève une exception, renvoie `{ ok: false, record: undefined }`
 * afin de ne pas jouer l'animation en boucle.
 */
export function readIntroRecord(storage?: StorageReader | null): IntroRecordReadResult {
  if (!storage) {
    return { ok: false, record: undefined }
  }
  try {
    const raw = storage.getItem(INTRO_STORAGE_KEY)
    return parseIntroRecord(raw)
  }
  catch {
    return { ok: false, record: undefined }
  }
}

/** Persiste le compteur en localStorage sans jamais lever d'exception. */
export function writeIntroRecord(storage: StorageWriter | null | undefined, record: IntroRecord): boolean {
  if (!storage || !isValidViews(record.views)) {
    return false
  }
  try {
    storage.setItem(INTRO_STORAGE_KEY, JSON.stringify({ views: record.views }))
    return true
  }
  catch {
    return false
  }
}

/**
 * Détermine si l'animation de transition Sestini Pizza -> Mich Pizza doit se jouer.
 * - `record === undefined` (storage KO / JSON invalide) => `false`.
 * - `record === null` (1re visite) => 0 vue.
 * - Active jusqu'à `endsAt` inclus (par défaut `2027-02-07T23:59:59+01:00`).
 */
export function shouldPlayIntro({
  now,
  record,
  endsAt = INTRO_DEFAULT_ENDS_AT,
  maxViews = INTRO_DEFAULT_MAX_VIEWS,
}: ShouldPlayIntroOptions): boolean {
  if (record === undefined) return false
  if (!Number.isInteger(maxViews) || maxViews <= 0) return false

  const nowTs = toTimestamp(now)
  const endsAtTs = toTimestamp(endsAt)
  if (!Number.isFinite(nowTs) || !Number.isFinite(endsAtTs)) return false
  if (nowTs > endsAtTs) return false

  if (record === null) return true
  if (!isValidViews(record.views)) return false
  return record.views < maxViews
}

/** Calcule le prochain état persisté ; l'incrément s'effectue au début de lecture (`start`). */
export function nextIntroRecord(
  record: IntroRecord | null | undefined,
  event: IntroRecordEvent = 'start',
): IntroRecord {
  const currentViews = record && isValidViews(record.views) ? record.views : 0
  if (event === 'start') {
    return { views: currentViews + 1 }
  }
  return { views: currentViews }
}

/** Routes exclues de l'animation d'introduction (`/atelier` et `/print`). */
export function isIntroExcludedPath(path: string): boolean {
  return /^\/(atelier|print)(\/|$)/.test(path)
}
