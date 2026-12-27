import { citySlug, officialCity } from './city'
import { DEFAULT_LOCALE, type ExceptionKind, type Locale, WEEKDAY_SLUGS, WEEKDAYS, type Weekday } from './constants'
import { addDays, diffDays, formatDayMonth, formatDayMonthFr, formatHour, isoDateInParis, isoWeekday, isWithin, timeInParis, weekdayName } from './dates'
import type { Translations } from './i18n'

export interface ScheduleLocation {
  id: string
  slug: string
  name: string
  address: string
  city: string
  zip: string
  lat: number
  lng: number
}

export interface ScheduleSeason {
  id: string
  name: string
  startsOn: string | null
  endsOn: string | null
  priority: number
  isDefault: boolean
  slots: { weekday: Weekday, locationId: string, opensAt: string, closesAt: string | null }[]
}

export interface ScheduleException {
  id: string
  kind: ExceptionKind
  startsOn: string
  endsOn: string
  locationId: string | null
  opensAt: string | null
  closesAt: string | null
  note: string | null
  i18n?: Translations<'note'> | null
}

export interface ScheduleData {
  locations: ScheduleLocation[]
  seasons: ScheduleSeason[]
  exceptions: ScheduleException[]
}

export interface ResolvedDay {
  date: string
  weekday: Weekday
  open: boolean
  location: ScheduleLocation | null
  opensAt: string | null
  closesAt: string | null
  seasonId: string | null
  exception: ScheduleException | null
}

/** Saison applicable à une date : la plus prioritaire dont les dates couvrent le jour, sinon la saison par défaut */
export function activeSeason(seasons: ScheduleSeason[], date: string): ScheduleSeason | null {
  const dated = seasons
    .filter(s => !s.isDefault && (s.startsOn || s.endsOn) && isWithin(date, s.startsOn, s.endsOn))
    .sort((a, b) => b.priority - a.priority)
  return dated[0] ?? seasons.find(s => s.isDefault) ?? null
}

/** Exception applicable : la plus récente (la plus courte en cas d'égalité) qui couvre le jour */
export function activeException(exceptions: ScheduleException[], date: string): ScheduleException | null {
  const matching = exceptions
    .filter(e => isWithin(date, e.startsOn, e.endsOn))
    .sort((a, b) => (b.startsOn.localeCompare(a.startsOn)) || (a.endsOn.localeCompare(b.endsOn)))
  return matching[0] ?? null
}

/** Ce qui se passe un jour donné : exception du jour, sinon planning de la saison */
export function resolveDay(data: ScheduleData, date: string): ResolvedDay {
  const weekday = isoWeekday(date)
  const season = activeSeason(data.seasons, date)
  const slot = season?.slots.find(s => s.weekday === weekday) ?? null
  const exception = activeException(data.exceptions, date)
  const findLocation = (id: string | null) => data.locations.find(l => l.id === id) ?? null

  const base: ResolvedDay = {
    date,
    weekday,
    open: Boolean(slot),
    location: findLocation(slot?.locationId ?? null),
    opensAt: slot?.opensAt ?? null,
    closesAt: slot?.closesAt ?? null,
    seasonId: season?.id ?? null,
    exception: null,
  }

  if (!exception) return base

  switch (exception.kind) {
    case 'closed':
      return { ...base, open: false, location: null, opensAt: null, closesAt: null, exception }
    case 'relocated':
      return {
        ...base,
        open: true,
        location: findLocation(exception.locationId) ?? base.location,
        opensAt: exception.opensAt ?? base.opensAt ?? '18:00',
        closesAt: exception.closesAt ?? base.closesAt,
        exception,
      }
    case 'hours':
      if (!base.open) return base
      return {
        ...base,
        opensAt: exception.opensAt ?? base.opensAt,
        closesAt: exception.closesAt ?? base.closesAt,
        exception,
      }
    case 'extra':
      return {
        ...base,
        open: true,
        location: findLocation(exception.locationId) ?? base.location,
        opensAt: exception.opensAt ?? '18:00',
        closesAt: exception.closesAt,
        exception,
      }
  }
}

export function resolveRange(data: ScheduleData, from: string, days: number): ResolvedDay[] {
  return Array.from({ length: days }, (_, i) => resolveDay(data, addDays(from, i)))
}

/** Au-delà, une fermeture est publiée jusqu'à sa fin sans détailler les services qu'elle contient */
const MAX_DAYS_AHEAD = 366

/** `days` jours, prolongés jusqu'à la fin de la fermeture qui couvre le dernier : un service peut s'y glisser */
export function resolveThroughClosure(data: ScheduleData, from: string, days: number): ResolvedDay[] {
  const range = resolveRange(data, from, days)
  const last = range.at(-1)
  const missing = last?.exception?.kind === 'closed' ? diffDays(last.date, last.exception.endsOn) : 0
  if (missing <= 0 || days >= MAX_DAYS_AHEAD) return range
  return resolveThroughClosure(data, from, Math.min(days + missing, MAX_DAYS_AHEAD))
}

/** Prochain jour d'ouverture à partir d'une date (incluse), sur 60 jours maximum */
export function nextOpenDay(data: ScheduleData, from: string): ResolvedDay | null {
  for (let i = 0; i < 60; i++) {
    const day = resolveDay(data, addDays(from, i))
    if (day.open) return day
  }
  return null
}

export type TonightStatus = 'open-now' | 'opens-later' | 'closed-now' | 'closed-today'

export interface Tonight {
  today: ResolvedDay
  status: TonightStatus
  next: ResolvedDay | null
}

/** État « ce soir » à l'instant `now`. Sans heure de fermeture, on considère 22h. */
export function tonight(data: ScheduleData, now: Date = new Date()): Tonight {
  const date = isoDateInParis(now)
  const time = timeInParis(now)
  const today = resolveDay(data, date)
  const next = nextOpenDay(data, addDays(date, 1))

  if (!today.open) return { today, status: 'closed-today', next }
  if (today.opensAt && time < today.opensAt) return { today, status: 'opens-later', next }
  if (time < (today.closesAt ?? '22:00')) return { today, status: 'open-now', next }
  return { today, status: 'closed-now', next }
}

/** Un jour ouvert de la semaine type, prêt à afficher (jamais d'heure de fermeture publique) */
export interface TypicalDay {
  weekday: Weekday
  dayName: string
  location: ScheduleLocation
  /** Nom officiel de la commune (« Vic-la-Gardiole ») */
  city: string
  citySlug: string
  opensAt: string
  openingLabel: string
}

/** Jours de la semaine type partageant un emplacement ou une commune (le premier emplacement fait foi) */
export interface TypicalGroup {
  location: ScheduleLocation
  city: string
  citySlug: string
  days: TypicalDay[]
}

export interface TypicalWeek {
  /** Jours ouverts, du lundi au dimanche */
  days: TypicalDay[]
  /** Jours sans créneau régulier, du lundi au dimanche */
  closedWeekdays: Weekday[]
  /** Groupes dans l'ordre du premier jour d'ouverture */
  byLocation: TypicalGroup[]
  byCity: TypicalGroup[]
}

function groupDays(days: TypicalDay[], keyOf: (day: TypicalDay) => string): TypicalGroup[] {
  const groups = new Map<string, TypicalGroup>()
  for (const day of days) {
    const key = keyOf(day)
    const group = groups.get(key) ?? { location: day.location, city: day.city, citySlug: day.citySlug, days: [] }
    group.days.push(day)
    groups.set(key, group)
  }
  return [...groups.values()]
}

/**
 * Semaine type à une date : créneaux de la saison active, sans aucune exception.
 * Ne se vide jamais pendant une fermeture (vacances, événement…).
 */
export function typicalWeek(data: ScheduleData, date: string): TypicalWeek {
  const season = activeSeason(data.seasons, date)
  const byWeekday = new Map<Weekday, TypicalDay>()
  for (const slot of season?.slots ?? []) {
    const location = data.locations.find(l => l.id === slot.locationId)
    if (!location || byWeekday.has(slot.weekday)) continue
    byWeekday.set(slot.weekday, {
      weekday: slot.weekday,
      dayName: WEEKDAY_SLUGS[slot.weekday],
      location,
      city: officialCity(location.city),
      citySlug: citySlug(location.city),
      opensAt: slot.opensAt,
      openingLabel: formatHour(slot.opensAt),
    })
  }
  const days = WEEKDAYS.flatMap(wd => byWeekday.get(wd) ?? [])
  return {
    days,
    closedWeekdays: WEEKDAYS.filter(wd => !byWeekday.has(wd)),
    byLocation: groupDays(days, d => d.location.id),
    byCity: groupDays(days, d => d.citySlug),
  }
}

/** Période où les horaires diffèrent de la semaine type ; `opensAt` null = fermé */
export interface SpecialHours {
  startsOn: string
  endsOn: string
  opensAt: string | null
  note: string | null
}

/**
 * Écarts entre les jours à venir et la semaine type, pour un emplacement ou, sans `locationId`, pour le camion.
 * Les jours d'une même fermeture forment une seule période, jusqu'à sa vraie fin même au-delà de `ahead`.
 */
export function specialHours(ahead: ResolvedDay[], usual: TypicalWeek, locationId?: string): SpecialHours[] {
  const periods: SpecialHours[] = []
  let running: ScheduleException | null = null
  for (const day of ahead) {
    const here = (id: string | undefined) => !locationId || id === locationId
    const usualOpening = usual.days.find(d => d.weekday === day.weekday && here(d.location.id))?.opensAt ?? null
    const opensAt = day.open && here(day.location?.id) ? day.opensAt : null
    const closure = day.exception?.kind === 'closed' ? day.exception : null

    if (closure && closure.id === running?.id) periods.at(-1)!.endsOn = day.date
    else if (closure || opensAt !== usualOpening) {
      periods.push({ startsOn: day.date, endsOn: day.date, opensAt, note: day.exception?.note?.trim() || null })
    }
    running = closure
  }
  if (running) periods.at(-1)!.endsOn = running.endsOn
  return periods
}

/** Mots du planning public, réunis ici pour servir aux pages comme au serveur */
const SCHEDULE_TEXT: Record<Locale, {
  closedToday: string
  closedUntil: (dayMonth: string) => string
  tonight: string
  tomorrow: string
  evening: (weekday: string) => string
}> = {
  fr: { closedToday: 'Fermé aujourd’hui', closedUntil: d => `Fermé jusqu’au ${d}`, tonight: 'Ce soir', tomorrow: 'Demain soir', evening: d => `${d} soir` },
  en: { closedToday: 'Closed today', closedUntil: d => `Closed until ${d}`, tonight: 'Tonight', tomorrow: 'Tomorrow evening', evening: d => `${d} evening` },
  es: { closedToday: 'Cerrado hoy', closedUntil: d => `Cerrado hasta el ${d}`, tonight: 'Esta noche', tomorrow: 'Mañana por la noche', evening: d => `${d} por la noche` },
  // « all’ » devant une voyelle : l’8 (otto) et l’11 (undici)
  it: { closedToday: 'Chiuso oggi', closedUntil: d => `Chiuso fino ${/^(?:8|11) /.test(d) ? 'all’' : 'al '}${d}`, tonight: 'Stasera', tomorrow: 'Domani sera', evening: d => `${d} sera` },
}

/** « Fermé aujourd’hui » si la fermeture se termine aujourd’hui, sinon « Fermé jusqu’au 4 janvier » */
export function closureTitle(endsOn: string, today: string, locale: Locale = DEFAULT_LOCALE): string {
  const text = SCHEDULE_TEXT[locale]
  return endsOn === today ? text.closedToday : text.closedUntil(formatDayMonth(endsOn, locale))
}

/** Fermeture exceptionnelle active aujourd'hui (congés, événement…) */
export interface ActiveClosure {
  startsOn: string
  endsOn: string
  note: string | null
  endsLabel: string
  isSingleDay: boolean
  /** Titre en français ; `closureTitle` le donne dans les autres langues */
  title: string
  i18n?: Translations<'note'> | null
}

export function activeClosure(state: Tonight): ActiveClosure | null {
  const exception = state.today.exception
  if (exception?.kind !== 'closed') return null
  return {
    startsOn: exception.startsOn,
    endsOn: exception.endsOn,
    note: exception.note?.trim() || null,
    endsLabel: formatDayMonthFr(exception.endsOn),
    isSingleDay: exception.startsOn === exception.endsOn,
    title: closureTitle(exception.endsOn, state.today.date),
    i18n: exception.i18n,
  }
}

/** Prochaine ouverture à afficher au public (jamais d'heure de fermeture) */
export interface NextOpening {
  date: string
  weekday: Weekday
  dayName: string
  /** « Ce soir », « Demain soir », « Samedi soir » ou « Mardi 5 janvier » ; `openingDayLabel` pour les autres langues */
  label: string
  isTonight: boolean
  location: ScheduleLocation
  /** Nom officiel de la commune (« Vic-la-Gardiole ») */
  city: string
  citySlug: string
  opensAt: string
  openingLabel: string
}

/** Jour d'ouverture vu d'aujourd'hui ; `fullDate` impose la date complète (pendant une fermeture) */
export function openingDayLabel(date: string, today: string, { fullDate = false, locale = DEFAULT_LOCALE }: { fullDate?: boolean, locale?: Locale } = {}): string {
  const text = SCHEDULE_TEXT[locale]
  const name = weekdayName(isoWeekday(date), locale)
  const capitalized = `${name.charAt(0).toUpperCase()}${name.slice(1)}`
  const delta = diffDays(today, date)
  if (fullDate || delta >= 7 || delta < 0) {
    return `${capitalized} ${formatDayMonth(date, locale)}`
  }
  if (delta === 0) return text.tonight
  if (delta === 1) return text.tomorrow
  return text.evening(capitalized)
}

/** Ce soir s'il reste du service, sinon le prochain jour ouvert */
export function nextOpening(state: Tonight): NextOpening | null {
  const { today, status, next } = state
  const day = today.open && today.location && status !== 'closed-now' ? today : next
  if (!day?.location) return null
  const opensAt = day.opensAt ?? '18:00'
  return {
    date: day.date,
    weekday: day.weekday,
    dayName: WEEKDAY_SLUGS[day.weekday],
    label: openingDayLabel(day.date, today.date, { fullDate: today.exception?.kind === 'closed' }),
    isTonight: day.date === today.date,
    location: day.location,
    city: officialCity(day.location.city),
    citySlug: citySlug(day.location.city),
    opensAt,
    openingLabel: formatHour(opensAt),
  }
}
