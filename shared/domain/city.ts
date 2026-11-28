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

export interface CityLocalProfile {
  intro: string
  accessNote: string
  montpellierDriveTime: string
  nearbyCommunes: string[]
  localHighlight: string
}

export interface CityPageData {
  slug: string
  city: string
  location: ScheduleLocation
  days: CityDaySchedule[]
  title: string
  description: string
  priceRange: string
  local: CityLocalProfile
  faq: CityFaqItem[]
}

const CITY_LOCAL_PROFILES: Record<string, CityLocalProfile> = {
  'pignan': {
    intro: 'Retrouvez le camion Sestini Pizza à Pignan, sur le parking de la Coopérative Oléicole, pour déguster nos pizzas artisanales de 31 cm cuites au feu de bois sur une pâte maison maturée de 24 h à 5 jours.',
    accessNote: 'Installé sur le parking de la Coopérative Oléicole (1 Ancienne Route de Cournonterral), le camion est facile d\'accès en voiture avec un stationnement immédiat à deux pas du centre de Pignan.',
    montpellierDriveTime: '10–15 min depuis Montpellier Ovalie / Croix d\'Argent · 20–25 min depuis Montpellier Centre',
    nearbyCommunes: [
      'Lavérune (5–10 min)',
      'Saussan (5–10 min)',
      'Cournonterral (5–10 min)',
      'Fabrègues (5–10 min)',
      'Saint-Jean-de-Védas (10–12 min)',
      'Montpellier Ovalie & Croix d\'Argent (10–15 min)',
    ],
    localHighlight: 'Un rendez-vous pratique en milieu et fin de semaine pour les habitants de Pignan et des villages de l\'ouest montpelliérain. Vous avez 15 minutes de route ? Demandez une cuisson à 80 % à la commande pour terminer la pizza 2 à 3 minutes au four très chaud chez vous.',
  },
  'villeneuve-les-maguelone': {
    intro: 'Le week-end, le camion Sestini Pizza vous accueille à Villeneuve-lès-Maguelone, sur le parking d\'Intermarché Super, avec ses pizzas au feu de bois façonnées à la main et garnies de produits frais, locaux et de saison.',
    accessNote: 'Stationné sur le parking d\'Intermarché Super (93 Rue des Troènes), l\'emplacement offre un grand parking gratuit et un accès direct depuis la D185, pratique au retour de la plage de Maguelone comme depuis le sud de Montpellier.',
    montpellierDriveTime: '10–15 min depuis Montpellier Près d\'Arènes / Sud · 15–20 min depuis Montpellier Centre',
    nearbyCommunes: [
      'Maurin / Lattes (5–15 min)',
      'Mireval (5–10 min)',
      'Fabrègues (5–10 min)',
      'Saint-Jean-de-Védas (12–15 min)',
      'Montpellier Près d\'Arènes & Sud (10–15 min)',
      'Montpellier Centre / Comédie (15–20 min)',
    ],
    localHighlight: 'Idéal pour un samedi ou un dimanche soir convivial en famille ou entre amis à Villeneuve-lès-Maguelone, Lattes ou Mireval. L\'appel dès 18h est vivement conseillé le week-end afin de réserver votre créneau de retrait.',
  },
  'vic-la-gardiole': {
    intro: 'Chaque jeudi soir, le camion Sestini Pizza fait étape à Vic-la-Gardiole, sur le parking de La Couleur des Saisons, pour des pizzas au feu de bois à emporter entre massif de la Gardiole, étangs et plages des Aresquiers.',
    accessNote: 'Situé sur le parking de La Couleur des Saisons (2 Chemin de la Source), le camion est accessible en quelques minutes depuis la D612 avec un stationnement simple juste devant le four à bois.',
    montpellierDriveTime: '15–20 min depuis Montpellier Sud / Près d\'Arènes · 20–25 min depuis Montpellier Centre',
    nearbyCommunes: [
      'Mireval (5–10 min)',
      'Frontignan (5–10 min)',
      'Villeneuve-lès-Maguelone (10–12 min)',
      'Balaruc-les-Bains / Bassin de Thau (12–15 min)',
      'Montpellier Près d\'Arènes (15–20 min)',
    ],
    localHighlight: 'L\'escale du jeudi entre Frontignan, Mireval et le bassin de Thau. Nos pizzas ne sont pas prédécoupées par défaut afin de conserver toute leur chaleur pendant le trajet — demandez la découpe si vous les dégustez tout de suite.',
  },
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

function buildLocalProfile(slug: string, city: string, location: ScheduleLocation): CityLocalProfile {
  const known = CITY_LOCAL_PROFILES[slug]
  if (known) return known
  return {
    intro: `Camion pizza au feu de bois à emporter à ${city}. Pâte maison maturée de 24 h à 5 jours, taille unique 31 cm, produits frais, locaux et de saison.`,
    accessNote: `Le camion s'installe à ${city}${location.name ? `, ${location.name}` : ''} (${location.address}, ${location.zip} ${city}).`,
    montpellierDriveTime: '10–25 min depuis Montpellier selon le quartier',
    nearbyCommunes: ['Montpellier sud et ouest'],
    localHighlight: 'Commande conseillée par téléphone dès 18h ou directement au camion. Cuisson à 80 % possible sur demande si vous rentrez plus loin.',
  }
}

function buildCityFaq(brand: string, city: string, location: ScheduleLocation, days: CityDaySchedule[], phone: string, priceRange: string, local: CityLocalProfile): CityFaqItem[] {
  return [
    {
      question: `Où se trouve le camion ${brand} à ${city} ?`,
      answer: `Le camion ${brand} s'installe à ${city}${location.name ? `, ${location.name}` : ''}, ${location.address}, ${location.zip} ${city}. ${local.accessNote}`,
    },
    {
      question: `Quels jours et à partir de quelle heure êtes-vous à ${city} ?`,
      answer: `Nous sommes présents à ${city} ${formatDaysWithOpeningHours(days)}. La fin de service varie généralement autour de 20h30–21h selon l'affluence et le stock de pâtons.`,
    },
    {
      question: `Comment commander une pizza à ${city} ?`,
      answer: `Appelez le ${phone} dès ${days[0]?.openingLabel ?? '18h'} en indiquant votre nom pour réserver votre créneau, ou passez directement au camion. Vous pouvez aussi demander une cuisson à 80 % ou la découpe de vos pizzas.`,
    },
    {
      question: `Faites-vous de la livraison ou du service sur place à ${city} ?`,
      answer: `Non, ${brand} propose la vente à emporter uniquement, à retirer au camion (pas de livraison, pas d'Uber Eats ni de salle). Temps de trajet depuis Montpellier : ${local.montpellierDriveTime}.`,
    },
    {
      question: `Quel est le prix et la taille des pizzas à ${city} ?`,
      answer: `Toutes nos pizzas sont façonnées en taille unique d'environ 31 cm et proposées de ${priceRange}. Toute la carte (pizzas, Pizza du moment, boissons, suppléments et allergènes) est consultable sur la page La carte.`,
    },
  ]
}

/** Construit les pages villes françaises depuis la semaine type (uniquement les communes avec créneau régulier) */
export function getCityPages(snap: CitySnapshotInput): CityPageData[] {
  const sourceDays = snap.typicalWeek?.length ? snap.typicalWeek : snap.week
  const byWeekday = new Map<Weekday, { location: ScheduleLocation, opensAt: string }>()
  for (const day of sourceDays) {
    if (!day || !day.open || !day.location) continue
    if (!snap.typicalWeek?.length && day.exception) continue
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

  const brand = getBrandName(snap)
  const phone = getPhone(snap)
  const priceRange = computePriceRange(snap)

  return [...byCity.entries()]
    .filter(([, { days }]) => days.length > 0)
    .map(([slug, { location, days }]) => {
      const city = officialCity(location.city)
      const local = buildLocalProfile(slug, city, location)
      return {
        slug,
        city,
        location,
        days,
        title: `Pizza au feu de bois à ${city} — ${brand}`,
        description: buildCityDescription(city, location, days, phone),
        priceRange,
        local,
        faq: buildCityFaq(brand, city, location, days, phone, priceRange, local),
      }
    })
}

export function getCityPageBySlug(slug: string, snap: CitySnapshotInput): CityPageData | undefined {
  return getCityPages(snap).find(page => page.slug === slug)
}
