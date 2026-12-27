import { DEFAULT_LOCALE, LANGUAGE_TAGS, type Locale, TIMEZONE, type Weekday, WEEKDAY_SLUGS } from './constants'

const PARIS_CLOCK = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIMEZONE,
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
})

/** Ce qu'affiche une horloge parisienne à un instant donné */
function parisClock(instant: Date | number) {
  const p = Object.fromEntries(PARIS_CLOCK.formatToParts(instant).map(part => [part.type, part.value]))
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}`, seconds: p.second! }
}

/** Écart entre l'heure de Paris et UTC à un instant donné (1 h en hiver, 2 h en été) */
function parisOffset(ms: number): number {
  const { date, time, seconds } = parisClock(ms)
  return Date.parse(`${date}T${time}:${seconds}Z`) - ms
}

/** Date du jour au format AAAA-MM-JJ, à l'heure de Paris */
export function isoDateInParis(date: Date = new Date()): string {
  return parisClock(date).date
}

/** Heure courante « HH:MM » à l'heure de Paris */
export function timeInParis(date: Date = new Date()): string {
  return parisClock(date).time
}

/**
 * Horodatage ISO → millisecondes UTC. Sans décalage explicite, il est lu à l'heure de Paris.
 * Heure sautée en mars : décalée d'une heure (02:30 → 03:30). Heure doublée en octobre : la seconde (heure d'hiver).
 * 24:00 = minuit le lendemain. Chaîne illisible ou date impossible → NaN.
 */
export function parseParisTimestamp(value: string): number {
  const text = value.trim()
  if (/(?:Z|[+-]\d{2}:?\d{2})$/i.test(text)) return Date.parse(text)

  const match = /^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}:\d{2})(?::(\d{2})(?:\.\d+)?)?)?$/.exec(text)
  if (!match) return Number.NaN
  const [, date, time = '00:00', seconds = '00'] = match
  const midnight = Date.parse(`${date}T00:00:00Z`)
  const wall = Date.parse(`${date}T${time}:${seconds}Z`)
  // Date.parse accepte le 31 février et le reporte en mars
  if (Number.isNaN(midnight) || Number.isNaN(wall) || new Date(midnight).toISOString().slice(0, 10) !== date) return Number.NaN

  // Deux passes : la première approche l'instant, la seconde corrige autour d'un changement d'heure
  const approx = wall - parisOffset(wall)
  return wall - parisOffset(approx)
}

/** Jour AAAA-MM-JJ, à Paris, d'un horodatage ISO. Une date seule est rendue telle quelle */
export function parisDay(iso: string): string {
  return iso.length === 10 ? iso : isoDateInParis(new Date(parseParisTimestamp(iso)))
}

/** Champ datetime-local (heure de Paris) → ISO UTC. Champ vide ou illisible → null */
export function parisInputToIso(local: string): string | null {
  const ms = parseParisTimestamp(local)
  return Number.isNaN(ms) ? null : new Date(ms).toISOString()
}

/** Horodatage ISO → champ datetime-local (heure de Paris), secondes comprises si elles ne sont pas nulles */
export function isoToParisInput(iso: string | null | undefined): string {
  if (!iso) return ''
  const { date, time, seconds } = parisClock(parseParisTimestamp(iso))
  return `${date}T${time}${seconds === '00' ? '' : `:${seconds}`}`
}

/** Formate en français, à l'heure de Paris, un instant ou un horodatage ISO */
export function formatParis(instant: Date | string, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat('fr-FR', { ...options, timeZone: TIMEZONE })
    .format(typeof instant === 'string' ? parseParisTimestamp(instant) : instant)
}

/** « 20 décembre 2026 » */
export function formatParisDate(iso: string): string {
  return formatParis(iso, { dateStyle: 'long' })
}

/** « 20 décembre 2026 à 23:59 » */
export function formatParisDateTime(iso: string): string {
  return formatParis(iso, { dateStyle: 'long', timeStyle: 'short' })
}

/** Jour ISO (1 = lundi … 7 = dimanche) d'une date AAAA-MM-JJ */
export function isoWeekday(isoDate: string): Weekday {
  const [y, m, d] = isoDate.split('-').map(Number) as [number, number, number]
  const day = new Date(Date.UTC(y, m - 1, d)).getUTCDay()
  return (day === 0 ? 7 : day) as Weekday
}

export function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number) as [number, number, number]
  const date = new Date(Date.UTC(y, m - 1, d + days))
  return date.toISOString().slice(0, 10)
}

/** Compare deux dates AAAA-MM-JJ (ordre lexicographique = ordre chronologique) */
export function isWithin(isoDate: string, start: string | null, end: string | null): boolean {
  if (start && isoDate < start) return false
  if (end && isoDate > end) return false
  return true
}

/** « 18:00 » → « 18h », « 18:30 » → « 18h30 » */
export function formatHour(hhmm: string): string {
  const [h, m] = hhmm.split(':')
  return m && m !== '00' ? `${Number(h)}h${m}` : `${Number(h)}h`
}

const FRENCH_MONTHS = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
] as const

/** « 2027-01-01 » → « 1er janvier », « 2027-01-04 » → « 4 janvier » */
export function formatDayMonthFr(isoDate: string): string {
  const [, m, d] = isoDate.split('-').map(Number) as [number, number, number]
  const day = d === 1 ? '1er' : String(d)
  return `${day} ${FRENCH_MONTHS[m - 1]}`
}

/** Jour et mois dans la langue demandée : « 4 janvier », « 4 January », « 4 de enero », « 1º gennaio » */
export function formatDayMonth(isoDate: string, locale: Locale = DEFAULT_LOCALE): string {
  if (locale === 'fr') return formatDayMonthFr(isoDate)
  const text = new Intl.DateTimeFormat(LANGUAGE_TAGS[locale], { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${isoDate}T00:00:00Z`))
  return locale === 'it' ? text.replace(/^1 /, '1º ') : text
}

/** « mardi », « Tuesday », « martes », « martedì » */
export function weekdayName(weekday: Weekday, locale: Locale = DEFAULT_LOCALE): string {
  if (locale === 'fr') return WEEKDAY_SLUGS[weekday]
  // Le 1er janvier 2024 est un lundi
  return new Intl.DateTimeFormat(LANGUAGE_TAGS[locale], { weekday: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2024, 0, weekday)))
}

/** Nombre de jours entre deux dates AAAA-MM-JJ (to - from) */
export function diffDays(from: string, to: string): number {
  const [y1, m1, d1] = from.split('-').map(Number) as [number, number, number]
  const [y2, m2, d2] = to.split('-').map(Number) as [number, number, number]
  const ms = Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)
  return Math.round(ms / 86_400_000)
}
