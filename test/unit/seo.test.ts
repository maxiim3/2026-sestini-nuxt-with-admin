import { describe, expect, it } from 'vitest'
import { cityPageJsonLd, llmsTxt, menuJsonLd, renderLlmsTxt, restaurantJsonLd } from '../../server/services/seo'
import type { PublicSnapshot } from '../../server/services/catalog'
import { DEFAULT_BRAND } from '../../shared/domain/brand'
import { getCityPages } from '../../shared/domain/city'
import { faqPageJsonLd, getAllFaqItems } from '../../shared/domain/faq'
import { LLMS_TXT_DISABLED } from '../../shared/domain/indexation'
import { typicalWeek } from '../../shared/domain/schedule'
import { parseSettings } from '../../shared/domain/settings'

const SITE_URL = DEFAULT_BRAND.siteUrl

const makeLoc = (id: string, slug: string, city: string, name: string, address: string, zip: string, lat: number, lng: number) => ({
  id,
  slug,
  name,
  address,
  city,
  zip,
  lat,
  lng,
})

const pignan = makeLoc('l1', 'pignan', 'Pignan', 'Parking Coopérative Oléicole', '1 Ancienne Route de Cournonterral', '34570', 43.57884, 3.75509)
const vic = makeLoc('l2', 'vic-la-gardiole', 'Vic La Gardiole', 'Parking La Couleur Des Saisons', '2 Chemin de la Source', '34110', 43.4986, 3.78784)
const villeneuve = makeLoc('l3', 'villeneuve', 'Villeneuve-lès-Maguelone', 'Parking Intermarché Super', '93 Rue des Troènes', '34750', 43.53764, 3.85798)
const eventLoc = makeLoc('l4', 'event-laverune', 'Lavérune', 'Place de la Mairie', '1 Place de la Mairie', '34880', 43.585, 3.805)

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

const regularWeek = [
  { date: '2026-11-24', weekday: 2, open: true, location: villeneuve, opensAt: '18:00', closesAt: null, seasonId: 's1', exception: null },
  { date: '2026-11-25', weekday: 3, open: true, location: pignan, opensAt: '18:00', closesAt: null, seasonId: 's1', exception: null },
  { date: '2026-11-26', weekday: 4, open: true, location: vic, opensAt: '18:00', closesAt: null, seasonId: 's1', exception: null },
  { date: '2026-11-27', weekday: 5, open: true, location: pignan, opensAt: '18:00', closesAt: null, seasonId: 's1', exception: null },
  { date: '2026-11-28', weekday: 6, open: true, location: villeneuve, opensAt: '18:00', closesAt: null, seasonId: 's1', exception: null },
  { date: '2026-11-29', weekday: 7, open: false, location: null, opensAt: null, closesAt: null, seasonId: 's1', exception: null },
  { date: '2026-11-30', weekday: 1, open: false, location: null, opensAt: null, closesAt: null, seasonId: 's1', exception: null },
]

const baseSnapshot = {
  publishedAt: '2026-11-28T18:00:00.000Z',
  settings: parseSettings({
    'site.brand': { name: DEFAULT_BRAND.name, shortName: DEFAULT_BRAND.shortName, tagline: DEFAULT_BRAND.tagline },
    'site.contact': {
      phone: '07 88 52 91 78',
      email: DEFAULT_BRAND.mailFromAddress,
      instagram: 'https://www.instagram.com/mich.pizza',
      facebook: 'https://www.facebook.com/mich.pizza',
    },
  }),
  typicalWeek: regularTypicalWeek,
  week: regularWeek,
  ahead: regularWeek,
  locations: [pignan, vic, villeneuve, eventLoc],
  menu: {
    id: 'm1',
    slug: 'automne-hiver',
    name: 'Automne-Hiver',
    tagline: null,
    i18n: {},
    sections: [
      {
        section: 'rouges',
        pizzas: [
          {
            id: 'p1',
            slug: 'marguerite',
            name: 'Marguerite',
            baseKind: 'tomate',
            baseLabel: 'Sauce tomate',
            priceCents: 1100,
            imageUrl: null,
            imageAlt: null,
            avant: [{ id: 'i1', slug: 'mozza', name: 'Mozzarella fior di latte', kind: 'fromage', allergens: ['lait'], i18n: {} }],
            apres: [{ id: 'i2', slug: 'basilic', name: 'Basilic frais', kind: 'herbe', allergens: [], i18n: {} }],
            allergens: ['gluten', 'lait', 'soja'],
            extraAllergens: [],
            tags: { vegetarian: true, meat: false, fish: false },
            i18n: {},
            archived: false,
          },
          {
            id: 'p2',
            slug: 'regina',
            name: 'Regina',
            baseKind: 'tomate',
            baseLabel: 'Sauce tomate',
            priceCents: 1350,
            imageUrl: null,
            imageAlt: null,
            avant: [{ id: 'i3', slug: 'jambon', name: 'Jambon blanc', kind: 'viande', allergens: [], i18n: {} }],
            apres: [],
            allergens: ['gluten', 'lait', 'soja'],
            extraAllergens: [],
            tags: { vegetarian: false, meat: true, fish: false },
            i18n: {},
            archived: false,
          },
        ],
      },
    ],
  },
  featured: [
    {
      id: 'f1',
      title: 'Pizza du moment',
      pitch: 'Potimarron rôti et noisettes',
      pizza: {
        id: 'p3',
        slug: 'automne',
        name: 'La Potimarron',
        baseKind: 'speciale',
        baseLabel: 'Crème de potimarron',
        priceCents: 1650,
        imageUrl: null,
        imageAlt: null,
        avant: [{ id: 'i4', slug: 'scamorza', name: 'Scamorza fumée', kind: 'fromage', allergens: ['lait'], i18n: {} }],
        apres: [{ id: 'i5', slug: 'noisettes', name: 'Noisettes torréfiées', kind: 'autre', allergens: ['fruits-a-coque'], i18n: {} }],
        allergens: ['fruits-a-coque', 'gluten', 'lait', 'soja'],
        extraAllergens: [],
        tags: { vegetarian: true, meat: false, fish: false },
        i18n: {},
        archived: false,
      },
    },
  ],
  drinks: [
    { id: 'd1', name: 'Bière Italienne', volume: '33cl', category: 'biere', priceCents: 350, position: 1, i18n: {} },
    { id: 'd2', name: 'Vin Rouge Local', volume: '75cl', category: 'vin', priceCents: 1200, position: 2, i18n: {} },
  ],
  supplements: [
    { id: 's1', label: 'Burrata entière', priceCents: 400, position: 1, i18n: {} },
  ],
  desserts: [],
} as unknown as PublicSnapshot

describe('SEO & GEO services', () => {
  it('conserve les 3 emplacements dans le JSON-LD et /llms.txt pendant une semaine 100 % fermée', () => {
    const closedWeek = regularWeek.map(day => ({
      ...day,
      open: false,
      location: null,
      opensAt: null,
      exception: { id: 'vac', kind: 'closed', startsOn: '2026-11-25', endsOn: '2026-12-01', locationId: null, opensAt: null, closesAt: null, note: 'Congés d\'hiver' },
    }))
    const closedHolidaySnap = { ...baseSnapshot, week: closedWeek, ahead: closedWeek } as unknown as PublicSnapshot

    const ld = restaurantJsonLd(closedHolidaySnap, SITE_URL)
    const graph = ld['@graph'] as Array<Record<string, unknown>>
    const restaurants = graph.filter(node => node['@type'] === 'Restaurant')
    expect(restaurants).toHaveLength(3)
    expect(restaurants.every(r => typeof r.hasMap === 'string' && r.hasMap.includes('google.com/maps'))).toBe(true)

    const root = graph[0]!
    expect(root.foundingDate).toBe('2022')
    expect(root.paymentAccepted).toBe('Cash, Credit Card')
    expect(root.currenciesAccepted).toBe('EUR')
    expect((root.subOrganization as unknown[]).length).toBe(3)
    const served = (root.areaServed as Array<{ name: string }>).map(a => a.name)
    expect(served).toContain('Montpellier')
    expect(served).toContain('Saint-Jean-de-Védas')
    expect(served).toContain('Frontignan')

    const txt = llmsTxt(closedHolidaySnap, SITE_URL)
    expect(txt).toContain('Pignan')
    expect(txt).toContain('Vic-la-Gardiole')
    expect(txt).toContain('Villeneuve-lès-Maguelone')
    expect(txt).toContain('Congés d\'hiver')
  })

  it('génère un /llms.txt complet avec toutes les données clés GEO et légales', () => {
    const txt = llmsTxt(baseSnapshot, SITE_URL)

    expect(txt).toContain('Last-Updated: 2026-11-28')
    expect(txt).toContain('2022')
    expect(txt).toContain('31 cm')
    expect(txt).toContain('80 %')
    expect(txt).toContain('220–250 °C')
    expect(txt).toContain('FODMAPs')
    expect(txt).toContain('contiennent bien du gluten')
    expect(txt).toContain('L3331-3')
    expect(txt).toContain('L3342-1')
    expect(txt).toContain('La Potimarron')
    expect(txt).toContain('Burrata entière')
    expect(txt).toContain('Bière Italienne')
    expect(txt).toContain(`${SITE_URL}/faq`)
    expect(txt).toContain(`${SITE_URL}/savoir-faire`)
    expect(txt).toContain(`${SITE_URL}/montpellier-et-alentours`)
  })

  it('traduit /llms.txt et relie ses versions entre elles', () => {
    const txt = llmsTxt(baseSnapshot, SITE_URL, 'en')
    expect(txt).toContain('Last-Updated: 2026-11-28')
    expect(txt).toContain('Tuesday, Saturday: Villeneuve-lès-Maguelone')
    expect(txt).toContain('from 18:00')
    expect(txt).toContain('do contain gluten')
    expect(txt).toContain('[vegetarian · other allergens: Tree nuts]')
    expect(txt).toContain(`${SITE_URL}/en/find-us`)
    expect(txt).toContain(`[Français](${SITE_URL}/llms.txt), [Español](${SITE_URL}/es/llms.txt)`)
    expect(txt).not.toMatch(/ :|dès|après cuisson|Boissons/)
    expect(llmsTxt(baseSnapshot, SITE_URL)).toContain(`[English](${SITE_URL}/en/llms.txt)`)

    const headings = (locale: 'fr' | 'en' | 'es' | 'it') => llmsTxt(baseSnapshot, SITE_URL, locale).match(/^(?:#+|- )/gm)
    for (const locale of ['en', 'es', 'it'] as const) expect(headings(locale)).toEqual(headings('fr'))
  })

  it('enrichit menuJsonLd avec Pizza du moment, suppléments, VegetarianDiet et inLanguage dynamique', () => {
    const frMenu = menuJsonLd(baseSnapshot, SITE_URL, 'fr')
    expect(frMenu.inLanguage).toBe('fr-FR')

    const enMenu = menuJsonLd(baseSnapshot, SITE_URL, 'en')
    expect(enMenu.inLanguage).toBe('en-GB')

    expect(frMenu.url).toBe(`${SITE_URL}/la-carte`)
    expect(enMenu.url).toBe(`${SITE_URL}/en/menu`)
    expect(enMenu.hasMenuSection.map(s => s.name)).toEqual(['Pizza of the moment', 'Tomato-base pizzas', 'Extras', 'Drinks'])

    const sectionNames = frMenu.hasMenuSection.map(s => s.name)
    expect(sectionNames).toContain('Pizza du moment')
    expect(sectionNames).toContain('Pizzas rouges')
    expect(sectionNames).toContain('Suppléments')
    expect(sectionNames).toContain('Boissons')

    const rouges = frMenu.hasMenuSection.find(s => s.name === 'Pizzas rouges')!
    const marguerite = rouges.hasMenuItem.find(i => i.name === 'Marguerite') as Record<string, unknown>
    const regina = rouges.hasMenuItem.find(i => i.name === 'Regina') as Record<string, unknown>
    expect(marguerite.suitableForDiet).toBe('https://schema.org/VegetarianDiet')
    expect(regina.suitableForDiet).toBeUndefined()
  })

  it('ne mentionne aucune Pizza du moment quand aucune n’est active', () => {
    const withoutFeatured = { ...baseSnapshot, featured: [] } as unknown as PublicSnapshot
    const texts = (snap: PublicSnapshot) => [
      llmsTxt(snap, SITE_URL),
      JSON.stringify(menuJsonLd(snap, SITE_URL, 'fr')),
      JSON.stringify(getCityPages(snap)),
      JSON.stringify(faqPageJsonLd(SITE_URL, { hasFeatured: snap.featured.length > 0 })),
    ]
    for (const text of texts(baseSnapshot)) expect(text).toMatch(/pizza du moment/i)
    for (const text of texts(withoutFeatured)) expect(text).not.toMatch(/pizzas? du moment/i)
  })

  it('évite la duplication du nœud Restaurant sur cityPageJsonLd', () => {
    const pages = getCityPages(baseSnapshot)
    const pignanPage = pages.find(p => p.slug === 'pignan')!
    const cityLd = cityPageJsonLd(pignanPage, baseSnapshot, SITE_URL)
    const graph = cityLd['@graph'] as Array<Record<string, unknown>>

    expect(graph.some(node => node['@type'] === 'Restaurant')).toBe(false)
    expect(graph.some(node => node['@type'] === 'FAQPage')).toBe(true)
    const webPage = graph.find(node => node['@type'] === 'WebPage')!
    expect(webPage.mainEntity).toEqual({ '@id': `${SITE_URL}/pignan#restaurant` })
  })

  it('filtre les communes sans créneau régulier dans getCityPages et différencie les contenus locaux', () => {
    const pages = getCityPages(baseSnapshot)
    expect(pages.map(p => p.slug)).toEqual(['villeneuve-les-maguelone', 'pignan', 'vic-la-gardiole'])
    expect(pages.some(p => p.slug === 'laverune')).toBe(false)
    expect(pages.every(p => p.days.length > 0)).toBe(true)

    // Contenus locaux distincts entre les 3 communes
    const intros = new Set(pages.map(p => p.local.intro))
    expect(intros.size).toBe(3)
  })

  it('génère un JSON-LD FAQPage valide contenant les informations vérifiées', () => {
    const items = getAllFaqItems({ brandName: DEFAULT_BRAND.name, phone: '07 88 52 91 78' })
    expect(items.length).toBeGreaterThanOrEqual(10)

    const ld = faqPageJsonLd(SITE_URL, { brandName: DEFAULT_BRAND.name, phone: '07 88 52 91 78' })
    expect(ld['@type']).toBe('FAQPage')
    expect(ld.inLanguage).toBe('fr-FR')
    expect(ld.mainEntity).toHaveLength(items.length)

    const serialized = JSON.stringify(ld)
    expect(serialized).toContain('31 cm')
    expect(serialized).toContain('80 %')
    expect(serialized).toContain('220 à 250 °C')
    expect(serialized).toContain('FODMAPs')
    expect(serialized).toContain('contiennent bien du gluten')
    expect(serialized).toContain('L3331-3')
    expect(serialized).toContain('L3342-1')
  })

  it('utilise les fallbacks Mich Pizza quand site.brand est absent', () => {
    const emptySettingsSnap = {
      ...baseSnapshot,
      settings: parseSettings({}),
      menu: null,
    } as unknown as PublicSnapshot

    const ld = restaurantJsonLd(emptySettingsSnap, SITE_URL)
    const root = (ld['@graph'] as Array<Record<string, unknown>>)[0]!
    expect(root.name).toBe('Mich Pizza')
    expect(root.alternateName).toEqual(['Mich', 'Mich Pizza Montpellier'])
    expect(root.url).toBe('https://www.mich-pizza.fr')

    const menu = menuJsonLd(emptySettingsSnap, SITE_URL)
    expect(menu.name).toBe('La carte Mich Pizza')

    const defaultFaq = getAllFaqItems()
    expect(defaultFaq.some(item => item.question.includes('Mich Pizza'))).toBe(true)
  })

  it('rend /llms.txt neutre quand le site n\'est pas indexable et complet quand il est live', () => {
    const disabled = renderLlmsTxt(baseSnapshot, SITE_URL, { indexable: false })
    expect(disabled).toBe(LLMS_TXT_DISABLED)
    expect(disabled).not.toContain(SITE_URL)
    expect(disabled).not.toContain('La Potimarron')

    const live = renderLlmsTxt(baseSnapshot, SITE_URL, { indexable: true })
    expect(live).toContain(`# ${DEFAULT_BRAND.name}`)
    expect(live).toContain(`${SITE_URL}/la-carte`)
  })
})
