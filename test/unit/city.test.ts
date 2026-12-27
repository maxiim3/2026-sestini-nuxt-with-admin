import { describe, expect, it } from 'vitest'
import { citySlug, getCityPageBySlug, getCityPages, missingCityPageError, officialCity } from '../../shared/domain/city'
import { formatPrice } from '../../shared/domain/money'
import { parseSettings } from '../../shared/domain/settings'
import type { PublicSnapshot } from '../../server/services/catalog'
import { typicalWeek } from '../../shared/domain/schedule'

const makeLoc = (id: string, slug: string, city: string, name: string, address: string, zip: string) => ({
  id,
  slug,
  name,
  address,
  city,
  zip,
  lat: 43.55,
  lng: 3.78,
})

const pignan = makeLoc('l1', 'pignan', 'Pignan', 'Parking Coopérative Oléicole', '1 Ancienne Route de Cournonterral', '34570')
const vic = makeLoc('l2', 'vic-la-gardiole', 'Vic La Gardiole', 'Parking La Couleur Des Saisons', '2 Chemin de la Source', '34110')
const villeneuve = makeLoc('l3', 'villeneuve', 'Villeneuve-lès-Maguelone', 'Parking Intermarché Super', '93 Rue des Troènes', '34750')

/** Semaine type réelle (mar. Villeneuve, mer. Pignan, jeu. Vic, ven. Pignan, sam. Villeneuve) via le domaine planning */
const regularTypicalWeek = typicalWeek({
  locations: [pignan, vic, villeneuve],
  seasons: [{
    id: 's1',
    name: 'Hors saison',
    startsOn: null,
    endsOn: null,
    priority: 0,
    isDefault: true,
    slots: [
      { weekday: 2, locationId: 'l3', opensAt: '18:00', closesAt: null },
      { weekday: 3, locationId: 'l1', opensAt: '18:00', closesAt: null },
      { weekday: 4, locationId: 'l2', opensAt: '18:00', closesAt: null },
      { weekday: 5, locationId: 'l1', opensAt: '18:00', closesAt: null },
      { weekday: 6, locationId: 'l3', opensAt: '18:00', closesAt: null },
    ],
  }],
  exceptions: [],
}, '2026-11-25')

const mockSnap = {
  settings: parseSettings({
    'site.contact': { phone: '07 88 52 91 78' },
    'site.brand': { name: 'Mich Pizza' },
  }),
  typicalWeek: regularTypicalWeek,
  week: [
    { date: '2026-11-24', weekday: 2, open: true, location: villeneuve, opensAt: '18:00', closesAt: null, seasonId: 's1', exception: null },
    { date: '2026-11-25', weekday: 3, open: true, location: pignan, opensAt: '18:00', closesAt: null, seasonId: 's1', exception: null },
    { date: '2026-11-26', weekday: 4, open: true, location: vic, opensAt: '18:00', closesAt: null, seasonId: 's1', exception: null },
    { date: '2026-11-27', weekday: 5, open: true, location: pignan, opensAt: '18:00', closesAt: null, seasonId: 's1', exception: null },
    { date: '2026-11-28', weekday: 6, open: true, location: villeneuve, opensAt: '18:00', closesAt: null, seasonId: 's1', exception: null },
    { date: '2026-11-29', weekday: 7, open: false, location: null, opensAt: null, closesAt: null, seasonId: 's1', exception: null },
    { date: '2026-11-30', weekday: 1, open: false, location: null, opensAt: null, closesAt: null, seasonId: 's1', exception: null },
  ],
  menu: {
    id: 'm1',
    slug: 'automne-hiver-2026',
    name: 'Automne-Hiver',
    tagline: null,
    i18n: {},
    sections: [
      {
        section: 'rouges',
        pizzas: [{ priceCents: 1100 }, { priceCents: 1400 }],
      },
    ],
  },
  featured: [{ pizza: { priceCents: 1700 } }],
} as unknown as PublicSnapshot

describe('city domain', () => {
  it('normalise le nom officiel et le slug ASCII des communes', () => {
    expect(officialCity('Vic La Gardiole')).toBe('Vic-la-Gardiole')
    expect(officialCity('Pignan')).toBe('Pignan')
    expect(citySlug('Pignan')).toBe('pignan')
    expect(citySlug('Vic La Gardiole')).toBe('vic-la-gardiole')
    expect(citySlug('Villeneuve-lès-Maguelone')).toBe('villeneuve-les-maguelone')
  })

  it('génère les 3 pages locales sans duplication et avec description SEO <= 160 caractères', () => {
    const pages = getCityPages(mockSnap)
    expect(pages.map(p => p.slug)).toEqual(['villeneuve-les-maguelone', 'pignan', 'vic-la-gardiole'])

    const villeneuvePage = pages.find(p => p.slug === 'villeneuve-les-maguelone')!
    expect(villeneuvePage.days.map(d => d.dayName)).toEqual(['mardi', 'samedi'])

    const pignanPage = pages.find(p => p.slug === 'pignan')!
    expect(pignanPage.days.map(d => d.dayName)).toEqual(['mercredi', 'vendredi'])
    expect(pignanPage.days[0]?.openingLabel).toBe('18h')
    expect(pignanPage.description.length).toBeLessThanOrEqual(160)
    expect(pignanPage.faq).toHaveLength(5)
    expect(pignanPage.faq[4]?.answer).toContain(`${formatPrice(1100)} - ${formatPrice(1700)}`)
  })

  it('retrouve une page ville par slug et renvoie undefined sinon', () => {
    expect(getCityPageBySlug('vic-la-gardiole', mockSnap)?.city).toBe('Vic-la-Gardiole')
    expect(getCityPageBySlug('montpellier', mockSnap)).toBeUndefined()
  })

  it('préserve les pages villes même si toutes les dates sont marquées en exception de fermeture', () => {
    const holidaySnap = {
      ...mockSnap,
      week: mockSnap.week.map(d => ({ ...d, open: false, location: null, exception: { id: 'vac', kind: 'closed' } })),
      locations: [pignan, vic, villeneuve],
    } as unknown as PublicSnapshot
    expect(getCityPages(holidaySnap).map(p => p.slug)).toEqual(['villeneuve-les-maguelone', 'pignan', 'vic-la-gardiole'])
  })

  it('utilise Mich Pizza par défaut quand site.brand est absent', () => {
    const pages = getCityPages({ ...mockSnap, settings: parseSettings({}) })
    const pignanPage = pages.find(p => p.slug === 'pignan')!
    expect(pignanPage.title).toBe('Pizza au feu de bois à Pignan — Mich Pizza')
    expect(pignanPage.local.intro).toContain('Mich Pizza')
  })
})

describe('page commune absente', () => {
  it('répond 503 si les données du site n’ont pas été chargées, 404 sinon', () => {
    expect(missingCityPageError(false).statusCode).toBe(503)
    expect(missingCityPageError(true).statusCode).toBe(404)
  })
})
