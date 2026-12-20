import { TIMEZONE } from './constants'

export const CONTEST_VILLAGES = ['pignan', 'vic-la-gardiole', 'villeneuve-les-maguelone'] as const
export type ContestVillage = (typeof CONTEST_VILLAGES)[number]

export const CONTEST_VILLAGE_LABELS: Record<ContestVillage, string> = {
  'pignan': 'Pignan',
  'vic-la-gardiole': 'Vic-la-Gardiole',
  'villeneuve-les-maguelone': 'Villeneuve-lès-Maguelone',
}

export const CONTEST_VILLAGE_LOCATIONS: Record<ContestVillage, string> = {
  'pignan': 'Parking Coopérative Oléicole (mercredi & vendredi)',
  'vic-la-gardiole': 'Parking La Couleur des Saisons (jeudi)',
  'villeneuve-les-maguelone': 'Parking Intermarché Super (samedi & dimanche)',
}

export const CONTEST_STATUSES = ['draft', 'active', 'drawn', 'closed'] as const
export type ContestStatus = (typeof CONTEST_STATUSES)[number]

export const CONTEST_PHASES = ['upcoming', 'open', 'ended', 'drawn', 'closed'] as const
export type ContestPhase = (typeof CONTEST_PHASES)[number]

export const PRIZE_KINDS = ['pizzas3', 'pizza1', 'stamp1'] as const
export type PrizeKind = (typeof PRIZE_KINDS)[number]

export interface PrizePlan {
  pizzas3: number
  pizza1: number
  stamp1: 'remaining' | number
}

export const DEFAULT_PRIZE_PLAN: PrizePlan = {
  pizzas3: 1,
  pizza1: 1,
  stamp1: 'remaining',
}

export const CONTEST_CONSENT_VERSION = '2026-11-v1'

/** Lien direct officiel d'avis Google Sestini Pizza (toujours 100 % dissocié du jeu et facultatif) */
export const GOOGLE_REVIEW_URL = 'https://g.page/r/CStzPiF6WEp3EAE/review'

export const PRIZE_LABELS: Record<PrizeKind, string> = {
  pizzas3: 'Trois pizzas au choix (31 cm)',
  pizza1: 'Une pizza au choix (31 cm)',
  stamp1: '1 tampon sur la carte de fidélité',
}

export const PRIZE_ESTIMATED_VALUES: Record<PrizeKind, string> = {
  pizzas3: 'environ 42 € TTC (3 pizzas 31 cm au choix sur la carte)',
  pizza1: 'environ 14 € TTC (1 pizza 31 cm au choix sur la carte)',
  stamp1: 'environ 1,40 € TTC (1/10e d’une pizza offerte sur carte de fidélité)',
}

/** Alphabet 32 caractères sans caractères ambigus (pas de 0, 1, I, O) */
export const PRIZE_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

const DISPOSABLE_EMAIL_DOMAINS = new Set([
  '10minutemail.com',
  '10minutemail.net',
  'burnermail.io',
  'courriel.fr.nf',
  'crazymailing.com',
  'discard.email',
  'dispostable.com',
  'emailondeck.com',
  'fakeinbox.com',
  'filzmail.com',
  'getairmail.com',
  'getnada.com',
  'grr.la',
  'guerrillamail.com',
  'guerrillamail.net',
  'guerrillamail.org',
  'guerrillamailblock.com',
  'inboxkitten.com',
  'jetable.fr.nf',
  'jetable.org',
  'mailcatch.com',
  'maildrop.cc',
  'mailinator.com',
  'mailnesia.com',
  'mintemail.com',
  'mohmal.com',
  'moncourrier.fr.nf',
  'monemail.fr.nf',
  'monmail.fr.nf',
  'mytemp.email',
  'nada.email',
  'sharklasers.com',
  'spamgourmet.com',
  'temp-mail.io',
  'temp-mail.org',
  'tempinbox.com',
  'tempmail.com',
  'tempmailo.com',
  'tempr.email',
  'throwaway.email',
  'tmpmail.net',
  'tmpmail.org',
  'trashmail.com',
  'trashmail.fr',
  'trashmail.net',
  'yopmail.com',
  'yopmail.fr',
  'yopmail.net',
])

const BASIC_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export type NormalizedEmailResult
  = | { ok: true, email: string, normalizedEmail: string }
    | { ok: false, reason: 'invalid' | 'plus_alias' | 'disposable', message: string }

function isDisposableDomain(domain: string): boolean {
  if (DISPOSABLE_EMAIL_DOMAINS.has(domain)) return true
  const parts = domain.split('.')
  for (let i = 1; i < parts.length - 1; i++) {
    if (DISPOSABLE_EMAIL_DOMAINS.has(parts.slice(i).join('.'))) return true
  }
  return false
}

/**
 * Normalise et valide une adresse e-mail pour le jeu concours :
 * - trim + minuscules
 * - refuse les alias « + » (anti-multi-participation)
 * - refuse les domaines jetables courants
 * - normalise les points sur gmail.com / googlemail.com
 */
export function normalizeContestEmail(raw: string): NormalizedEmailResult {
  const email = raw.trim().toLowerCase()
  if (!email || email.length > 254 || !BASIC_EMAIL_RE.test(email)) {
    return { ok: false, reason: 'invalid', message: 'Veuillez saisir une adresse e-mail valide.' }
  }

  const atIndex = email.indexOf('@')
  const local = email.slice(0, atIndex)
  const domain = email.slice(atIndex + 1)

  if (
    !local
    || local.length > 64
    || local.startsWith('.')
    || local.endsWith('.')
    || local.includes('..')
    || !domain
    || domain.startsWith('.')
    || domain.endsWith('.')
    || domain.includes('..')
  ) {
    return { ok: false, reason: 'invalid', message: 'Veuillez saisir une adresse e-mail valide.' }
  }

  if (local.includes('+')) {
    return {
      ok: false,
      reason: 'plus_alias',
      message: 'Les adresses contenant un signe « + » ne sont pas acceptées pour le jeu.',
    }
  }

  if (isDisposableDomain(domain)) {
    return {
      ok: false,
      reason: 'disposable',
      message: 'Les adresses e-mail jetables ou temporaires ne sont pas acceptées.',
    }
  }

  if (domain === 'gmail.com' || domain === 'googlemail.com') {
    const canonicalLocal = local.replace(/\./g, '')
    if (!canonicalLocal) {
      return { ok: false, reason: 'invalid', message: 'Veuillez saisir une adresse e-mail valide.' }
    }
    return { ok: true, email, normalizedEmail: `${canonicalLocal}@gmail.com` }
  }

  return { ok: true, email, normalizedEmail: `${local}@${domain}` }
}

/** Génère un code de gain au format XXXX-XXXX via crypto (alphabet 32 chars sans ambiguïté) */
export function generatePrizeCode(getBytes?: (length: number) => Uint8Array): string {
  const bytes = getBytes ? getBytes(8) : crypto.getRandomValues(new Uint8Array(8))
  let chars = ''
  for (let i = 0; i < 8; i++) {
    chars += PRIZE_CODE_ALPHABET[bytes[i]! & 31]!
  }
  return `${chars.slice(0, 4)}-${chars.slice(4, 8)}`
}

/** Nettoie une saisie utilisateur de code de gain → format XXXX-XXXX */
export function normalizePrizeCode(raw: string): string {
  const clean = raw.toUpperCase().replace(/[^A-Z0-9]/g, '')
  if (clean.length === 8) return `${clean.slice(0, 4)}-${clean.slice(4, 8)}`
  return raw.trim().toUpperCase()
}

export function isValidPrizeCode(code: string): boolean {
  const normalized = normalizePrizeCode(code)
  return /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{4}-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{4}$/.test(normalized)
}

/** Entier aléatoire cryptographique uniforme dans [0, maxExclusive) sans biais modulo */
function cryptoRandomInt(maxExclusive: number): number {
  if (maxExclusive <= 1) return 0
  const maxUint32 = 0x1_0000_0000
  const limit = maxUint32 - (maxUint32 % maxExclusive)
  const buf = new Uint32Array(1)
  let value: number
  do {
    crypto.getRandomValues(buf)
    value = buf[0]!
  } while (value >= limit)
  return value % maxExclusive
}

/** Mélange cryptographique de Fisher-Yates (non mutatif) */
export function shuffleCrypto<T>(items: readonly T[]): T[] {
  const arr = [...items]
  for (let i = arr.length - 1; i > 0; i--) {
    const j = cryptoRandomInt(i + 1)
    const tmp = arr[i]!
    arr[i] = arr[j]!
    arr[j] = tmp
  }
  return arr
}

export interface DrawCandidate {
  id: string
  village: ContestVillage
}

export interface DrawAssignment {
  entryId: string
  village: ContestVillage
  prizeKind: PrizeKind
  prizeLabel: string
}

/**
 * Tirage cryptographique indépendant par village (pignan, vic-la-gardiole, villeneuve-les-maguelone).
 * En mode 100 % gagnant (`allWin: true`), chaque participant confirmé reçoit un lot sans alcool :
 * 1 × Trois pizzas au choix (31 cm), 1 × Une pizza au choix (31 cm), puis 1 tampon fidélité pour tous les autres.
 */
export function drawContestWinners(
  entries: readonly DrawCandidate[],
  prizePlan: PrizePlan = DEFAULT_PRIZE_PLAN,
  allWin = true,
): DrawAssignment[] {
  const seen = new Set<string>()
  const byVillage: Record<ContestVillage, DrawCandidate[]> = {
    'pignan': [],
    'vic-la-gardiole': [],
    'villeneuve-les-maguelone': [],
  }

  for (const entry of entries) {
    if (seen.has(entry.id)) continue
    seen.add(entry.id)
    byVillage[entry.village].push(entry)
  }

  const assignments: DrawAssignment[] = []
  const pizzas3Quota = Math.max(0, Math.floor(prizePlan.pizzas3))
  const pizza1Quota = Math.max(0, Math.floor(prizePlan.pizza1))

  for (const village of CONTEST_VILLAGES) {
    const shuffled = shuffleCrypto(byVillage[village])
    let cursor = 0

    for (let i = 0; i < pizzas3Quota && cursor < shuffled.length; i++, cursor++) {
      assignments.push({
        entryId: shuffled[cursor]!.id,
        village,
        prizeKind: 'pizzas3',
        prizeLabel: PRIZE_LABELS.pizzas3,
      })
    }

    for (let i = 0; i < pizza1Quota && cursor < shuffled.length; i++, cursor++) {
      assignments.push({
        entryId: shuffled[cursor]!.id,
        village,
        prizeKind: 'pizza1',
        prizeLabel: PRIZE_LABELS.pizza1,
      })
    }

    const stampQuota = prizePlan.stamp1 === 'remaining'
      ? (allWin ? shuffled.length - cursor : 0)
      : Math.max(0, Math.floor(prizePlan.stamp1))

    for (let i = 0; i < stampQuota && cursor < shuffled.length; i++, cursor++) {
      assignments.push({
        entryId: shuffled[cursor]!.id,
        village,
        prizeKind: 'stamp1',
        prizeLabel: PRIZE_LABELS.stamp1,
      })
    }
  }

  return assignments
}

const PARIS_PARTS = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIMEZONE,
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
})

function parisWallClockMs(ms: number): number {
  const p = Object.fromEntries(PARIS_PARTS.formatToParts(new Date(ms)).map(part => [part.type, part.value]))
  return Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute), Number(p.second))
}

/**
 * Interprète un horodatage ISO (avec offset explicite ou heure locale de Paris si naïf) en millisecondes UTC.
 */
export function parseParisTimestamp(iso: string): number {
  const trimmed = iso.trim()
  if (/(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed)) {
    return Date.parse(trimmed)
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(trimmed)
  if (!match) return Date.parse(trimmed)
  const y = Number(match[1])
  const mo = Number(match[2])
  const d = Number(match[3])
  const h = Number(match[4] ?? 0)
  const mi = Number(match[5] ?? 0)
  const s = Number(match[6] ?? 0)
  const guess = Date.UTC(y, mo - 1, d, h, mi, s)
  let ms = guess - (parisWallClockMs(guess) - guess)
  ms = guess - (parisWallClockMs(ms) - ms)
  return ms
}

export interface ContestPhaseInput {
  status: ContestStatus
  startsAt: string
  endsAt: string
  drawnAt?: string | null
}

/** Détermine la phase courante d'un jeu concours en heure de Paris */
export function getContestPhase(contest: ContestPhaseInput, now: Date = new Date()): ContestPhase {
  if (contest.status === 'closed') return 'closed'
  if (contest.status === 'drawn' || contest.drawnAt) return 'drawn'
  if (contest.status === 'draft') return 'upcoming'

  const nowMs = now.getTime()
  const startMs = parseParisTimestamp(contest.startsAt)
  const endMs = parseParisTimestamp(contest.endsAt)

  if (nowMs < startMs) return 'upcoming'
  if (nowMs <= endMs) return 'open'
  return 'ended'
}

/** Masque une adresse e-mail pour affichage public sans exposer les données personnelles */
export function maskEmail(email: string): string {
  const [local, domain] = email.split('@')
  if (!local || !domain) return '***'
  if (local.length <= 2) return `${local[0] ?? '*'}***@${domain}`
  return `${local[0]}***${local[local.length - 1]}@${domain}`
}

/** Formate une date complète en français (heure de Paris) */
export function formatParisDate(iso: string): string {
  return new Intl.DateTimeFormat('fr-FR', {
    dateStyle: 'long',
    timeZone: TIMEZONE,
  }).format(new Date(parseParisTimestamp(iso)))
}

/** Formate une date et heure complète en français (heure de Paris) */
export function formatParisDateTime(iso: string): string {
  return new Intl.DateTimeFormat('fr-FR', {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: TIMEZONE,
  }).format(new Date(parseParisTimestamp(iso)))
}

/** Préfixes de routes réservés au module jeu concours (public + onglet admin) */
export const CONTEST_ROUTE_PREFIXES = [
  '/jeu',
  '/reglement-jeu',
  '/confirmer',
  '/gain',
  '/atelier/jeux',
] as const

/** Normalise la valeur du flag runtimeConfig.public.features.contest (env ou booléen) */
export function isContestFeatureEnabled(value: unknown): boolean {
  if (typeof value === 'boolean') return value
  if (typeof value === 'number') return value === 1
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase()
    return normalized === 'true' || normalized === '1'
  }
  return false
}

/** Indique si un chemin appartient aux routes du jeu concours (insensible à la casse et aux préfixes locale) */
export function isContestRoutePath(path: string): boolean {
  const normalized = (path.split(/[?#]/, 1)[0] ?? '')
    .toLowerCase()
    .replace(/\/+$/, '') || '/'
  const withoutLocale = normalized.replace(/^\/(?:en|es|it)(?=\/|$)/, '') || '/'
  return CONTEST_ROUTE_PREFIXES.some(prefix => withoutLocale === prefix || withoutLocale.startsWith(`${prefix}/`))
}
