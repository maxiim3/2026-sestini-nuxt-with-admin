import { citySlug, getCityPages, officialCity, type CityPageData } from '../../shared/domain/city'
import { DEFAULT_LOCALE, DOUGH_ALLERGENS, GOOGLE_REVIEW_URL, LANGUAGE_TAGS, type Locale, LOCALES } from '../../shared/domain/constants'
import { LLMS_TXT_DISABLED } from '../../shared/domain/indexation'
import { formatHour, parisDay, weekdayName } from '../../shared/domain/dates'
import { formatPrice, priceRange } from '../../shared/domain/money'
import { type ScheduleLocation, specialHours, type TypicalDay, type TypicalGroup } from '../../shared/domain/schedule'
import { translated } from '../../shared/domain/i18n'
import type { PizzaView, PublicSnapshot } from './catalog'
import { LLMS_TEXT } from './llms-text'
import { menuText, PAGE_PATHS } from './seo-text'

const SCHEMA_DAYS = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

const NEIGHBORING_AREA_SERVED = [
  'Montpellier',
  'Villeneuve-lès-Maguelone',
  'Pignan',
  'Vic-la-Gardiole',
  'Saint-Jean-de-Védas',
  'Lattes',
  'Lavérune',
  'Fabrègues',
  'Mireval',
  'Cournonterral',
  'Saussan',
  'Frontignan',
]

function googleMapsUrl(location: Pick<ScheduleLocation, 'lat' | 'lng'>) {
  return `https://www.google.com/maps/search/?api=1&query=${location.lat},${location.lng}`
}

/**
 * Semaine type, puis fermetures et horaires exceptionnels datés, pour un emplacement ou pour le camion.
 * Google ne documente que les entrées datées de `openingHoursSpecification` (fermé = 00:00-00:00) ;
 * schema.org prévoit `specialOpeningHoursSpecification` : on publie les deux.
 */
function openingHours(snap: PublicSnapshot, days: TypicalDay[], locationId?: string) {
  const special = specialHours(snap.ahead, snap.typicalWeek, locationId).map(({ startsOn, endsOn, opensAt, note }) => ({
    '@type': 'OpeningHoursSpecification',
    'opens': opensAt ?? '00:00',
    ...(opensAt ? {} : { closes: '00:00' }),
    'validFrom': startsOn,
    'validThrough': endsOn,
    ...(note ? { description: note } : {}),
  }))
  return {
    openingHoursSpecification: [
      ...days.map(d => ({ '@type': 'OpeningHoursSpecification', 'dayOfWeek': `https://schema.org/${SCHEMA_DAYS[d.weekday]}`, 'opens': d.opensAt })),
      ...special,
    ],
    ...(special.length ? { specialOpeningHoursSpecification: special } : {}),
  }
}

/** Lieux hors semaine type où une exception envoie le camion (marché, soirée…) ; ceux d'une prochaine saison attendent leur date */
function oneOffLocations(snap: PublicSnapshot): ScheduleLocation[] {
  const known = new Set(snap.typicalWeek.byLocation.map(group => group.location.id))
  const upcoming = snap.ahead.flatMap(({ open, location, exception }) =>
    (open && location && exception?.locationId === location.id && !known.has(location.id) ? [location] : []))
  return [...new Map(upcoming.map(location => [location.id, location])).values()]
}

/** Un restaurant par emplacement : ceux de la semaine type, jamais vidés par une fermeture, et les lieux ponctuels (`days` vide) */
function locationRestaurantNode(snap: PublicSnapshot, siteUrl: string, { location, city, citySlug: slug, days }: TypicalGroup) {
  const brand = snap.settings['site.brand']
  const id = `${siteUrl}/#restaurant`
  const opensLabel = days[0]?.openingLabel ?? '18h'
  // Un lieu ponctuel n'a pas de page commune
  const page = days.length ? `${siteUrl}/${slug}` : `${siteUrl}/nous-trouver`
  const service = days.length
    ? `à emporter le ${days.map(d => d.dayName).join(' et le ')} dès ${opensLabel}`
    : 'à emporter, service exceptionnel'

  return {
    '@type': 'Restaurant',
    '@id': `${page}#${days.length ? 'restaurant' : location.slug}`,
    'name': `${brand.name} ${city}`,
    'description': `Camion pizza au feu de bois ${brand.name} à ${city} (${location.name}), pizzas artisanales 31 cm ${service} (fin de service vers 20h30–21h selon l'affluence). Pâte maison maturée 24 h à 5 jours, pas de livraison.`,
    'url': page,
    'telephone': snap.settings.phoneE164,
    'image': `${siteUrl}/og/home-fr.jpg`,
    'foundingDate': '2022',
    'servesCuisine': ['Pizza', 'Italienne'],
    'priceRange': priceRange(snap) ?? '€€',
    'paymentAccepted': 'Cash, Credit Card',
    'currenciesAccepted': 'EUR',
    'hasMap': googleMapsUrl(location),
    'hasMenu': `${siteUrl}/la-carte`,
    'acceptsReservations': false,
    'parentOrganization': { '@id': id },
    'address': { '@type': 'PostalAddress', 'streetAddress': location.address, 'addressLocality': city, 'postalCode': location.zip, 'addressRegion': 'Occitanie', 'addressCountry': 'FR' },
    'geo': { '@type': 'GeoCoordinates', 'latitude': location.lat, 'longitude': location.lng },
    ...openingHours(snap, days, location.id),
  }
}

export function restaurantJsonLd(snap: PublicSnapshot, siteUrl: string) {
  const brand = snap.settings['site.brand']
  const id = `${siteUrl}/#restaurant`
  const contact = snap.settings['site.contact']

  const places = [
    ...snap.typicalWeek.byLocation,
    ...oneOffLocations(snap).map(location => ({ location, city: officialCity(location.city), citySlug: citySlug(location.city), days: [] })),
  ].map(group => locationRestaurantNode(snap, siteUrl, group))
  const areaNames = [...new Set([...NEIGHBORING_AREA_SERVED, ...places.map(p => p.address.addressLocality)])]

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': ['Organization', 'FoodEstablishment'],
        '@id': id,
        'name': brand.name,
        'alternateName': [brand.shortName, `${brand.name} Montpellier`],
        'description': `Camion pizza au feu de bois près de Montpellier depuis 2022. Pâte maison à maturation lente à froid (24 h à 5 jours), taille unique 31 cm, produits frais, locaux et de saison. Vente à emporter uniquement du mardi au samedi dès 18h (fin de service vers 20h30–21h selon l'affluence), pas de livraison.`,
        'url': siteUrl,
        'logo': `${siteUrl}/icons/icon-512.png`,
        'image': `${siteUrl}/og/home-fr.jpg`,
        'slogan': brand.tagline,
        'foundingDate': '2022',
        'telephone': snap.settings.phoneE164,
        'email': contact.email,
        'sameAs': [contact.facebook, contact.instagram].filter(Boolean),
        'servesCuisine': ['Pizza', 'Italienne'],
        'priceRange': priceRange(snap) ?? '€€',
        'paymentAccepted': 'Cash, Credit Card',
        'currenciesAccepted': 'EUR',
        'hasMenu': `${siteUrl}/la-carte`,
        'acceptsReservations': false,
        'areaServed': areaNames.map(name => ({ '@type': 'City', name })),
        ...openingHours(snap, snap.typicalWeek.days),
        'subOrganization': places.map(p => ({ '@id': p['@id'] })),
      },
      { '@type': 'WebSite', '@id': `${siteUrl}/#website`, 'url': siteUrl, 'name': brand.name, 'inLanguage': ['fr-FR', 'en-GB', 'es-ES', 'it-IT'], 'publisher': { '@id': id } },
      ...places,
    ],
  }
}

/**
 * Données structurées ciblées d'une page commune (`/[city]`).
 * Référence le nœud `Restaurant` déjà présent dans le graphe global (layout) afin d'éviter toute duplication d'entité.
 */
export function cityPageJsonLd(page: CityPageData, _snap: PublicSnapshot, siteUrl: string) {
  const restaurantId = `${siteUrl}/${page.slug}#restaurant`
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${siteUrl}/${page.slug}#webpage`,
        'url': `${siteUrl}/${page.slug}`,
        'name': page.title,
        'description': page.description,
        'inLanguage': 'fr-FR',
        'isPartOf': { '@id': `${siteUrl}/#website` },
        'about': { '@id': restaurantId },
        'mainEntity': { '@id': restaurantId },
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${siteUrl}/${page.slug}#breadcrumb`,
        'itemListElement': [
          { '@type': 'ListItem', 'position': 1, 'name': 'Accueil', 'item': siteUrl },
          { '@type': 'ListItem', 'position': 2, 'name': 'Montpellier et alentours', 'item': `${siteUrl}/montpellier-et-alentours` },
          { '@type': 'ListItem', 'position': 3, 'name': page.city, 'item': `${siteUrl}/${page.slug}` },
        ],
      },
      {
        '@type': 'FAQPage',
        '@id': `${siteUrl}/${page.slug}#faq`,
        'inLanguage': 'fr-FR',
        'about': { '@id': restaurantId },
        'mainEntity': page.faq.map(({ question, answer }) => ({
          '@type': 'Question',
          'name': question,
          'acceptedAnswer': {
            '@type': 'Answer',
            'text': answer,
          },
        })),
      },
    ],
  }
}

function pizzaMenuItem(pizza: PizzaView, locale: Locale) {
  const description = [
    translated(pizza, 'baseLabel', locale),
    ...pizza.avant.map(i => translated(i, 'name', locale)),
    ...pizza.apres.map(i => translated(i, 'name', locale)),
  ].filter(Boolean).join(', ')

  return {
    '@type': 'MenuItem',
    'name': translated(pizza, 'name', locale),
    ...(description ? { description } : {}),
    ...(pizza.tags.vegetarian ? { suitableForDiet: 'https://schema.org/VegetarianDiet' } : {}),
    'offers': { '@type': 'Offer', 'price': (pizza.priceCents / 100).toFixed(2), 'priceCurrency': 'EUR' },
  }
}

export function menuJsonLd(snap: PublicSnapshot, siteUrl: string, locale: Locale = 'fr') {
  const simpleItem = (name: string, cents: number, description?: string) => ({
    '@type': 'MenuItem',
    name,
    ...(description ? { description } : {}),
    'offers': { '@type': 'Offer', 'price': (cents / 100).toFixed(2), 'priceCurrency': 'EUR' },
  })

  const text = menuText(locale)
  const sections = [
    ...(snap.featured.length
      ? [{
          name: snap.featured.length > 1 ? text.featuredMany : text.featured,
          items: snap.featured.map(f => pizzaMenuItem(f.pizza, locale)),
        }]
      : []),
    ...(snap.menu?.sections ?? []).map(s => ({
      name: text.sections[s.section],
      items: s.pizzas.map(p => pizzaMenuItem(p, locale)),
    })),
    ...(snap.supplements.length
      ? [{
          name: text.supplements,
          items: snap.supplements.map(supp => simpleItem(translated(supp, 'label', locale), supp.priceCents)),
        }]
      : []),
    {
      name: text.drinks,
      items: snap.drinks.map(d => simpleItem(`${translated(d, 'name', locale)}${d.volume ? ` ${d.volume}` : ''}`, d.priceCents)),
    },
  ].filter(s => s.items.length)

  const url = `${siteUrl}${PAGE_PATHS[locale].menu}`
  return {
    '@context': 'https://schema.org',
    '@type': 'Menu',
    '@id': `${url}#menu`,
    'name': `${text.title} ${snap.menu ? translated(snap.menu, 'name', locale) : snap.settings['site.brand'].name}`,
    'url': url,
    'inLanguage': LANGUAGE_TAGS[locale],
    'offeredBy': { '@id': `${siteUrl}/#restaurant` },
    'hasMenuSection': sections.map(s => ({ '@type': 'MenuSection', 'name': s.name, 'hasMenuItem': s.items })),
  }
}

const bullets = (lines: string[]) => lines.map(line => `- ${line}`).join('\n')
const LANGUAGE_NAMES: Record<Locale, string> = { fr: 'Français', en: 'English', es: 'Español', it: 'Italiano' }

/** Fiche complète et citable du site pour les assistants IA (https://llmstxt.org) */
export function renderLlmsTxt(snap: PublicSnapshot, siteUrl: string, options: { indexable: boolean, locale?: Locale }): string {
  if (!options.indexable) return LLMS_TXT_DISABLED
  return llmsTxt(snap, siteUrl, options.locale)
}

export function llmsTxt(snap: PublicSnapshot, siteUrl: string, locale: Locale = DEFAULT_LOCALE) {
  const brand = snap.settings['site.brand']
  const contact = snap.settings['site.contact']
  const text = LLMS_TEXT[locale]
  const { colon, pages } = text
  const paths = PAGE_PATHS[locale]
  const hour = (hhmm = '18:00') => (locale === DEFAULT_LOCALE ? formatHour(hhmm) : hhmm)
  const price = (cents: number) => formatPrice(cents, LANGUAGE_TAGS[locale])
  const others = LOCALES.filter(l => l !== locale)

  const pizzaLine = (p: PizzaView) => {
    const names = (items: PizzaView['avant']) => items.map(i => translated(i, 'name', locale))
    const before = [translated(p, 'baseLabel', locale), ...names(p.avant)].filter(Boolean).join(', ')
    const after = p.apres.length ? `${locale === DEFAULT_LOCALE ? ' ;' : ';'} ${text.afterBaking}${colon} ${names(p.apres).join(', ')}` : ''
    const extraAllergens = p.allergens.filter(a => !DOUGH_ALLERGENS.includes(a)).map(a => text.allergens.labels[a])
    const tags = [
      p.tags.vegetarian ? text.vegetarian : '',
      extraAllergens.length ? `${text.allergens.extra}${colon} ${extraAllergens.join(', ')}` : '',
    ].filter(Boolean)
    return `${translated(p, 'name', locale)} (${price(p.priceCents)})${colon} ${before}${after}${tags.length ? ` [${tags.join(' · ')}]` : ''}`
  }

  const week = bullets(snap.typicalWeek.byLocation.map(({ location, city, days }) =>
    `${days.map(d => weekdayName(d.weekday, locale)).join(', ')}${colon} ${city}, ${location.name}, ${location.address} ${location.zip}, ${text.from(hour(days[0]?.opensAt))} (${googleMapsUrl(location)})`))

  const upcoming = bullets(snap.week.flatMap(({ date, open, location, exception }) => {
    if (!exception) return []
    const state = open ? `${location ? officialCity(location.city) : text.open} (${text.exceptional})` : text.closed
    return [`${date}${colon} ${state}${exception.note ? ` — ${translated(exception, 'note', locale)}` : ''}`]
  }))

  const menuSections = (snap.menu?.sections ?? [])
    .map(s => `### ${text.sections[s.section]}\n${bullets(s.pizzas.map(pizzaLine))}`)
    .join('\n\n')
  const featured = bullets(snap.featured.map(f => `${translated(f, 'title', locale)} — ${pizzaLine(f.pizza)}`))
  const supplements = bullets(snap.supplements.map(s => `${translated(s, 'label', locale)}${colon} ${price(s.priceCents)}`))
  const drinks = bullets(snap.drinks.map(d => `${translated(d, 'name', locale)}${d.volume ? ` (${d.volume})` : ''}${colon} ${price(d.priceCents)}`))

  const links = bullets([
    `[${pages.home}](${siteUrl}${paths.home})`,
    `[${pages.menu}](${siteUrl}${paths.menu})`,
    `[${pages.findUs}](${siteUrl}${paths.findUs})`,
    `[${pages.surroundings}](${siteUrl}/montpellier-et-alentours)`,
    `[${pages.craft}](${siteUrl}/savoir-faire)`,
    `[${pages.faq}](${siteUrl}/faq)`,
    ...getCityPages(snap).map(p => `[${pages.city(p.city)}](${siteUrl}/${p.slug})`),
    `${pages.versions}${colon} ${others.map(l => `[${LANGUAGE_NAMES[l]}](${siteUrl}${PAGE_PATHS[l].home})`).join(', ')}`,
    `${pages.thisFile}${colon} ${others.map(l => `[${LANGUAGE_NAMES[l]}](${siteUrl}${l === DEFAULT_LOCALE ? '' : `/${l}`}/llms.txt)`).join(', ')}`,
  ])

  const socials = bullets([
    contact.instagram ? `Instagram${colon} ${contact.instagram}` : '',
    contact.facebook ? `Facebook${colon} ${contact.facebook}` : '',
    `${text.reviews}${colon} ${GOOGLE_REVIEW_URL}`,
  ].filter(Boolean))

  return `# ${brand.name}${snap.publishedAt ? `\nLast-Updated: ${parisDay(snap.publishedAt)}` : ''}

> ${text.intro(contact.phone, snap.settings.phoneE164)}

## ${text.week}
${week}
${upcoming ? `\n## ${text.exceptions}\n${upcoming}\n` : ''}
## ${text.travel.title}
${bullets(text.travel.lines)}

## ${text.product.title}
${bullets(text.product.lines(snap.featured.length > 0))}

## ${text.storage.title}
${bullets(text.storage.lines)}

## ${text.order.title}
${bullets(text.order.lines(contact.phone))}

## ${text.allergens.title}
${text.allergens.text(`${siteUrl}${paths.menu}`)}
${featured ? `\n## ${text.featured}\n${featured}\n` : ''}
## ${text.menu} ${snap.menu ? translated(snap.menu, 'name', locale) : ''}
${menuSections}
${supplements ? `\n## ${text.supplements}\n${supplements}\n` : ''}${drinks ? `\n## ${text.drinks}\n${drinks}\n` : ''}
## ${pages.title}
${links}

## ${text.links}
${socials}
`
}
