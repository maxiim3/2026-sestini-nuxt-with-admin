import en from '../../i18n/locales/en.json'
import es from '../../i18n/locales/es.json'
import fr from '../../i18n/locales/fr.json'
import it from '../../i18n/locales/it.json'
import { DEFAULT_LOCALE, LANGUAGE_TAGS, type Locale, LOCALES } from '../../shared/domain/constants'
import { formatHour, weekdayName } from '../../shared/domain/dates'
import { translated, type Translations } from '../../shared/domain/i18n'
import { closureTitle, openingDayLabel } from '../../shared/domain/schedule'
import type { PublicSnapshot } from '../../server/services/catalog'

const DICTIONARIES: Record<Locale, Record<string, unknown>> = { fr, en, es, it }

export const LOCALE_NAMES: Record<Locale, string> = {
  fr: 'Français',
  en: 'English',
  es: 'Español',
  it: 'Italiano',
}

export type PageRouteKey = 'home' | 'menu' | 'findUs' | 'legal'

export const ROUTE_SLUGS: Record<Locale, Record<PageRouteKey, string>> = {
  fr: {
    home: '/',
    menu: '/la-carte',
    findUs: '/nous-trouver',
    legal: '/mentions-legales',
  },
  en: {
    home: '/en',
    menu: '/en/menu',
    findUs: '/en/find-us',
    legal: '/en/legal-notice',
  },
  es: {
    home: '/es',
    menu: '/es/carta',
    findUs: '/es/encuentranos',
    legal: '/es/aviso-legal',
  },
  it: {
    home: '/it',
    menu: '/it/menu',
    findUs: '/it/dove-siamo',
    legal: '/it/note-legali',
  },
}

export const FRENCH_ONLY_SLUGS = new Set([
  '/pignan',
  '/vic-la-gardiole',
  '/villeneuve-les-maguelone',
  '/faq',
  '/savoir-faire',
  '/montpellier-et-alentours',
])

export const LEGAL_SEO_DESCRIPTIONS: Record<Locale, string> = {
  fr: 'Mentions légales de {brand} : éditeur, hébergement, crédits et politique de confidentialité sans cookie publicitaire.',
  en: 'Legal notice for {brand}: publisher, hosting, credits and cookie-free privacy policy.',
  es: 'Aviso legal de {brand}: editor, alojamiento, créditos y política de privacidad sin cookies publicitarias.',
  it: 'Note legali di {brand}: editore, hosting, crediti e informativa sulla privacy senza cookie pubblicitari.',
}

const FR_PATH_TO_KEY = new Map<string, PageRouteKey>([
  ['/', 'home'],
  ['/la-carte', 'menu'],
  ['/nous-trouver', 'findUs'],
  ['/mentions-legales', 'legal'],
])

const ANY_PATH_TO_KEY = new Map<string, { locale: Locale, key: PageRouteKey }>()
for (const locale of LOCALES) {
  for (const [key, path] of Object.entries(ROUTE_SLUGS[locale]) as [PageRouteKey, string][]) {
    ANY_PATH_TO_KEY.set(path, { locale, key })
  }
}

export function normalizePathname(pathname: string): string {
  const clean = pathname.split(/[?#]/, 1)[0] || '/'
  if (clean === '/') return '/'
  return clean.replace(/\/+$/, '') || '/'
}

export function localeFromPath(pathname: string): Locale {
  const normalized = normalizePathname(pathname)
  const match = /^\/(en|es|it)(?:\/|$)/.exec(normalized)
  return (match?.[1] as Locale | undefined) ?? DEFAULT_LOCALE
}

export function routeKeyFromPath(pathname: string): PageRouteKey | null {
  return ANY_PATH_TO_KEY.get(normalizePathname(pathname))?.key ?? null
}

export function routePath(key: PageRouteKey, locale: Locale): string {
  return ROUTE_SLUGS[locale][key]
}

/** Traduit un lien interne (avec query/hash préservés) si la cible existe dans la langue demandée. */
export function localizeHref(href: string, locale: Locale): string {
  if (!href.startsWith('/')) return href
  const [pathPart, rest = ''] = href.split(/(?=[?#])/, 2)
  const normalized = normalizePathname(pathPart || '/')
  const key = FR_PATH_TO_KEY.get(normalized)
  if (!key) return href
  return `${ROUTE_SLUGS[locale][key]}${rest}`
}

/** URL de bascule de langue : une page française seulement redirige vers l'accueil de la langue choisie. */
export function switchLocaleUrl(pathname: string, target: Locale): string {
  const normalized = normalizePathname(pathname)
  const key = routeKeyFromPath(normalized)
  if (key) return ROUTE_SLUGS[target][key]
  return ROUTE_SLUGS[target].home
}

function getNested(obj: Record<string, unknown>, key: string): string | undefined {
  let cursor: unknown = obj
  for (const part of key.split('.')) {
    if (!cursor || typeof cursor !== 'object' || !(part in cursor)) return undefined
    cursor = (cursor as Record<string, unknown>)[part]
  }
  return typeof cursor === 'string' ? cursor : undefined
}

export function t(locale: Locale, key: string, vars?: Record<string, string | number>): string {
  const raw = getNested(DICTIONARIES[locale], key) ?? getNested(DICTIONARIES.fr, key) ?? key
  const unescaped = raw.replace(/\{'@'\}/g, '@')
  if (!vars) return unescaped
  return unescaped.replace(/\{(\w+)\}/g, (_, k: string) => (vars[k] !== undefined ? String(vars[k]) : `{${k}}`))
}

export function tr<T extends object, K extends keyof T & string>(
  entity: T & { i18n?: Translations | null },
  field: K,
  locale: Locale,
): T[K] {
  return translated(entity, field, locale)
}

export function formatPrice(cents: number, locale: Locale): string {
  const tag = LANGUAGE_TAGS[locale]
  return new Intl.NumberFormat(tag, {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
  }).format(cents / 100)
}

export function formatLocalizedHour(hhmm: string | null | undefined, locale: Locale): string {
  if (!hhmm) return ''
  if (locale === 'fr') return formatHour(hhmm)
  const [h, m] = hhmm.split(':').map(Number) as [number, number]
  return new Intl.DateTimeFormat(LANGUAGE_TAGS[locale], { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' })
    .format(new Date(Date.UTC(2026, 0, 1, h, m)))
}

export function formatLocalizedDate(
  iso: string,
  locale: Locale,
  options: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long' },
): string {
  const [y, mo, d] = iso.split('-').map(Number) as [number, number, number]
  return new Intl.DateTimeFormat(LANGUAGE_TAGS[locale], { ...options, timeZone: 'UTC' }).format(new Date(Date.UTC(y, mo - 1, d)))
}

export function formatAgo(ms: number, locale: Locale): string {
  const days = Math.max(0, Math.floor((Date.now() - ms) / 86_400_000))
  const [size, unit] = ([[365, 'year'], [30, 'month'], [7, 'week'], [1, 'day']] as const).find(([length]) => days >= length) ?? [1, 'day']
  return new Intl.RelativeTimeFormat(LANGUAGE_TAGS[locale], { numeric: 'auto' }).format(-Math.floor(days / size), unit)
}

export function getLocalizedSchedule(snapshot: PublicSnapshot, locale: Locale) {
  const todayDate = snapshot.tonight.today.date
  const closure = snapshot.closure
    ? {
        ...snapshot.closure,
        title: closureTitle(snapshot.closure.endsOn, todayDate, locale),
        note: snapshot.closure.note ? tr(snapshot.closure, 'note', locale) : null,
      }
    : null

  const nextOpening = snapshot.nextOpening
    ? (() => {
        const next = snapshot.nextOpening
        const label = openingDayLabel(next.date, todayDate, { fullDate: Boolean(snapshot.closure), locale })
        return {
          ...next,
          label,
          labelInSentence: locale === 'en' ? label : label.toLowerCase(),
          dayName: weekdayName(next.weekday, locale),
          openingLabel: formatLocalizedHour(next.opensAt, locale) || next.openingLabel,
        }
      })()
    : null

  const regularDays = snapshot.typicalWeek.days.map(day => ({
    ...day,
    dayName: weekdayName(day.weekday, locale),
    openingLabel: formatLocalizedHour(day.opensAt, locale),
  }))

  return { closure, nextOpening, regularDays }
}
