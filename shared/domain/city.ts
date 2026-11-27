import { WEEKDAY_SLUGS, type Weekday } from './constants'
import { formatPrice } from './money'
import type { ScheduleLocation } from './schedule'

export interface CitySnapshotInput {
  settings?: Record<string, unknown>
  typicalWeek?: Array<{
    weekday: number
    open: boolean
    location: ScheduleLocation | null
    opensAt: string | null
    exception: unknown | null
  } | null>
  week: Array<{
    weekday: number
    open: boolean
    location: ScheduleLocation | null
    opensAt: string | null
    exception: unknown | null
  } | null>
  locations?: ScheduleLocation[]
  menu?: {
    sections: Array<{ pizzas: Array<{ priceCents: number }> }>
  } | null
  featured?: Array<{ pizza: { priceCents: number } }>
}

export interface CityDaySchedule {
  weekday: Weekday
  dayName: string
  opensAt: string
  openingLabel: string
}

export interface CityFaqItem {
  question: string
  answer: string
}

export interface CityPageData {
  slug: string
  city: string
  location: ScheduleLocation
  days: CityDaySchedule[]
  title: string
  description: string
  priceRange: string
  faq: CityFaqItem[]
}

/** Nom officiel de la commune pour le SEO et les données structurées */
export function officialCity(city: string): string {
  return city === 'Vic La Gardiole' ? 'Vic-la-Gardiole' : city
}

/** Slug ASCII minuscule d'une commune (identique aux URLs de production Next) */
export function citySlug(city: string): string {
  return officialCity(city)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

/** Formate 18:00 en 18h ou 18:30 en 18h30 */
export function formatOpeningHour(opensAt: string): string {
  const [h = '18', m = '00'] = opensAt.split(':')
  return `${Number(h)}h${m === '00' ? '' : m}`
}

function getBrandName(snap: CitySnapshotInput): string {
  const brand = (snap.settings?.['site.brand'] ?? {}) as { name?: string }
  return brand.name || 'Sestini Pizza'
}

function getPhone(snap: CitySnapshotInput): string {
  const contact = (snap.settings?.['site.contact'] ?? {}) as { phone?: string }
  return contact.phone ?? '07 88 52 91 78'
}

function computePriceRange(snap: CitySnapshotInput): string {
  const prices = [
    ...(snap.menu?.sections.flatMap(s => s.pizzas.map(p => p.priceCents)) ?? []),
    ...(snap.featured?.map(f => f.pizza.priceCents) ?? []),
  ]
  if (!prices.length) return '€€'
  return `${formatPrice(Math.min(...prices))} - ${formatPrice(Math.max(...prices))}`
}

function formatDaysList(days: CityDaySchedule[]): string {
  return days.map(d => `le ${d.dayName}`).join(' et ')
}

function formatDaysWithOpeningHours(days: CityDaySchedule[]): string {
  const uniqueHours = new Set(days.map(d => d.openingLabel))
  if (uniqueHours.size === 1 && days[0]) {
    return `${formatDaysList(days)} dès ${days[0].openingLabel}`
  }
  return days.map(d => `le ${d.dayName} dès ${d.openingLabel}`).join(' et ')
}

function buildCityDescription(city: string, location: ScheduleLocation, days: CityDaySchedule[], phone: string): string {
  const daysList = days.map(d => d.dayName).join(' et ')
  const openingHour = days[0]?.openingLabel ?? '18h'
  const place = location.name ? ` (${location.name})` : ''
  const withOnSite = `Camion pizza au feu de bois à ${city}${place} : à emporter ${daysList} dès ${openingHour}. Commande au ${phone} ou sur place.`
  if (withOnSite.length <= 160) return withOnSite
  const withoutOnSite = `Camion pizza au feu de bois à ${city}${place} : à emporter ${daysList} dès ${openingHour}. Commande au ${phone}.`
  if (withoutOnSite.length <= 160) return withoutOnSite
  return `Camion pizza au feu de bois à ${city} : à emporter ${daysList} dès ${openingHour}. Commande au ${phone}.`
}

function buildCityFaq(brand: string, city: string, location: ScheduleLocation, days: CityDaySchedule[], phone: string, priceRange: string): CityFaqItem[] {
  return [
    {
      question: `Où se trouve le camion ${brand} à ${city} ?`,
      answer: `Le camion ${brand} s'installe à ${city}${location.name ? `, ${location.name}` : ''}, ${location.address}, ${location.zip} ${city}.`,
    },
    {
      question: `Quels jours et à partir de quelle heure êtes-vous à ${city} ?`,
      answer: `Nous sommes présents à ${city} ${formatDaysWithOpeningHours(days)}. L'heure de fin de service varie selon les soirs.`,
    },
    {
      question: `Comment commander une pizza à ${city} ?`,
      answer: `Appelez-nous au ${phone} pendant les heures d'ouverture pour commander à l'avance, ou passez directement sur place au camion.`,
    },
    {
      question: `Faites-vous de la livraison ou du service sur place à ${city} ?`,
      answer: `Non, ${brand} propose la vente à emporter uniquement, à retirer sur place. Il n'y a pas de livraison ni de salle.`,
    },
    {
      question: 'Quel est le prix des pizzas ?',
      answer: `Les pizzas de la carte actuelle sont proposées de ${priceRange}. Toute la carte (pizzas, boissons, suppléments et allergènes) est consultable en ligne sur la page La carte.`,
    },
  ]
}

/** Construit les pages villes françaises depuis la semaine type (indépendante des fermetures) */
export function getCityPages(snap: CitySnapshotInput): CityPageData[] {
  const sourceDays = snap.typicalWeek?.length ? snap.typicalWeek : snap.week
  const byWeekday = new Map<Weekday, { location: ScheduleLocation, opensAt: string }>()
  for (const day of sourceDays) {
    if (!day || !day.open || !day.location) continue
    if (!snap.typicalWeek && day.exception) continue
    const wd = day.weekday as Weekday
    if (!byWeekday.has(wd)) {
      byWeekday.set(wd, { location: day.location, opensAt: day.opensAt ?? '18:00' })
    }
  }

  const byCity = new Map<string, { location: ScheduleLocation, days: CityDaySchedule[] }>()
  const sortedWeekdays = [...byWeekday.keys()].sort((a, b) => a - b)
  for (const weekday of sortedWeekdays) {
    const info = byWeekday.get(weekday)!
    const slug = citySlug(info.location.city)
    const entry = byCity.get(slug) ?? { location: info.location, days: [] }
    entry.days.push({
      weekday,
      dayName: WEEKDAY_SLUGS[weekday],
      opensAt: info.opensAt,
      openingLabel: formatOpeningHour(info.opensAt),
    })
    byCity.set(slug, entry)
  }

  // Assure qu'un emplacement référencé reste en 200 même si un planning saisonnier est temporairement vide
  for (const location of snap.locations ?? []) {
    const slug = citySlug(location.city)
    if (!byCity.has(slug)) byCity.set(slug, { location, days: [] })
  }

  const brand = getBrandName(snap)
  const phone = getPhone(snap)
  const priceRange = computePriceRange(snap)

  return [...byCity.entries()].map(([slug, { location, days }]) => {
    const city = officialCity(location.city)
    return {
      slug,
      city,
      location,
      days,
      title: `Pizza au feu de bois à ${city} : emplacement et horaires`,
      description: buildCityDescription(city, location, days, phone),
      priceRange,
      faq: buildCityFaq(brand, city, location, days, phone, priceRange),
    }
  })
}

export function getCityPageBySlug(slug: string, snap: CitySnapshotInput): CityPageData | undefined {
  return getCityPages(snap).find(page => page.slug === slug)
}
