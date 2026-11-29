import { citySlug, formatOpeningHour, getCityPages, officialCity, type CityPageData } from '../../shared/domain/city'
import { ALLERGEN_LABELS, DOUGH_ALLERGENS, WEEKDAY_SLUGS, type Locale, type Weekday } from '../../shared/domain/constants'
import { ALCOHOL_LEGAL_NOTICE_FR, GOOGLE_REVIEW_URL } from '../../shared/domain/faq'
import { formatPrice } from '../../shared/domain/money'
import type { ScheduleLocation } from '../../shared/domain/schedule'
import type { PizzaView, PublicSnapshot } from './catalog'

const SCHEMA_DAYS = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

const LOCALE_LANGUAGE_TAGS: Record<Locale, string> = {
  fr: 'fr-FR',
  en: 'en-GB',
  es: 'es-ES',
  it: 'it-IT',
}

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

export interface TypicalWeekEntry {
  location: ScheduleLocation
  days: { weekday: Weekday, opensAt: string }[]
}

function brandInfo(snap: PublicSnapshot) {
  const brand = (snap.settings['site.brand'] ?? {}) as { name?: string, shortName?: string, tagline?: string }
  return {
    name: brand.name || 'Sestini Pizza',
    shortName: brand.shortName || 'Sestini',
    tagline: brand.tagline || 'La pizza au feu de bois',
  }
}

function phoneRaw(snap: PublicSnapshot) {
  const contact = (snap.settings['site.contact'] ?? {}) as { phone?: string }
  return contact.phone ?? '07 88 52 91 78'
}

function phoneE164(snap: PublicSnapshot) {
  return phoneRaw(snap).replace(/\D/g, '').replace(/^0/, '+33')
}

function googleMapsUrl(location: Pick<ScheduleLocation, 'lat' | 'lng'>) {
  return `https://www.google.com/maps/search/?api=1&query=${location.lat},${location.lng}`
}

function allPrices(snap: PublicSnapshot) {
  return [
    ...(snap.menu?.sections.flatMap(s => s.pizzas.map(p => p.priceCents)) ?? []),
    ...snap.featured.map(f => f.pizza.priceCents),
  ]
}

/**
 * Semaine type (indépendante des vacances / exceptions) : lieu → jours d'ouverture.
 * Lit prioritairement `snap.typicalWeek` afin de ne jamais vider le JSON-LD ni `/llms.txt`
 * lorsqu'une semaine de fermeture exceptionnelle est en cours.
 */
export function typicalWeek(snap: PublicSnapshot): TypicalWeekEntry[] {
  const sourceDays = snap.typicalWeek?.length ? snap.typicalWeek : snap.week.slice(0, 7)
  const useTypical = Boolean(snap.typicalWeek?.length)
  const byWeekday = new Map<Weekday, { location: ScheduleLocation, opensAt: string }>()

  for (const day of sourceDays) {
    if (!day || !day.open || !day.location) continue
    if (!useTypical && day.exception) continue
    const wd = day.weekday as Weekday
    if (!byWeekday.has(wd)) {
      byWeekday.set(wd, { location: day.location, opensAt: day.opensAt ?? '18:00' })
    }
  }

  const byLocation = new Map<string, TypicalWeekEntry>()
  const sortedWeekdays = [...byWeekday.keys()].sort((a, b) => a - b)
  for (const weekday of sortedWeekdays) {
    const info = byWeekday.get(weekday)!
    const entry = byLocation.get(info.location.id) ?? { location: info.location, days: [] }
    entry.days.push({ weekday, opensAt: info.opensAt })
    byLocation.set(info.location.id, entry)
  }

  return [...byLocation.values()]
}

function locationRestaurantNode(snap: PublicSnapshot, siteUrl: string, location: ScheduleLocation, days: { weekday: Weekday, opensAt: string }[]) {
  const brand = brandInfo(snap)
  const id = `${siteUrl}/#restaurant`
  const prices = allPrices(snap)
  const priceRange = prices.length ? `${formatPrice(Math.min(...prices))} - ${formatPrice(Math.max(...prices))}` : '€€'
  const telephone = phoneE164(snap)
  const city = officialCity(location.city)
  const slug = citySlug(location.city)
  const opensLabel = formatOpeningHour(days[0]?.opensAt ?? '18:00')

  return {
    '@type': 'Restaurant',
    '@id': `${siteUrl}/${slug}#restaurant`,
    'name': `${brand.name} ${city}`,
    'description': `Camion pizza au feu de bois ${brand.name} à ${city} (${location.name}), pizzas artisanales 31 cm à emporter le ${days.map(d => WEEKDAY_SLUGS[d.weekday]).join(' et le ')} dès ${opensLabel} (fin de service vers 20h30–21h selon l'affluence). Pâte maison maturée 24 h à 5 jours, pas de livraison.`,
    'url': `${siteUrl}/${slug}`,
    telephone,
    'image': `${siteUrl}/og/home-fr.jpg`,
    'foundingDate': '2022',
    'servesCuisine': ['Pizza', 'Italienne'],
    priceRange,
    'paymentAccepted': 'Cash, Credit Card',
    'currenciesAccepted': 'EUR',
    'hasMap': googleMapsUrl(location),
    'hasMenu': `${siteUrl}/la-carte`,
    'acceptsReservations': false,
    'parentOrganization': { '@id': id },
    'address': { '@type': 'PostalAddress', 'streetAddress': location.address, 'addressLocality': city, 'postalCode': location.zip, 'addressRegion': 'Occitanie', 'addressCountry': 'FR' },
    'geo': { '@type': 'GeoCoordinates', 'latitude': location.lat, 'longitude': location.lng },
    'openingHoursSpecification': days.map(d => ({ '@type': 'OpeningHoursSpecification', 'dayOfWeek': `https://schema.org/${SCHEMA_DAYS[d.weekday]}`, 'opens': d.opensAt })),
  }
}

export function restaurantJsonLd(snap: PublicSnapshot, siteUrl: string) {
  const brand = brandInfo(snap)
  const id = `${siteUrl}/#restaurant`
  const prices = allPrices(snap)
  const priceRange = prices.length ? `${formatPrice(Math.min(...prices))} - ${formatPrice(Math.max(...prices))}` : '€€'
  const contact = (snap.settings['site.contact'] ?? {}) as { email?: string, instagram?: string, facebook?: string }
  const telephone = phoneE164(snap)

  const places = typicalWeek(snap).map(({ location, days }) => locationRestaurantNode(snap, siteUrl, location, days))
  const areaNames = [...new Set([...NEIGHBORING_AREA_SERVED, ...places.map(p => p.address.addressLocality)])]

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': ['Organization', 'FoodEstablishment'],
        '@id': id,
        'name': brand.name,
        'alternateName': [brand.shortName, `${brand.name} Montpellier`],
        'description': `Camion pizza au feu de bois près de Montpellier depuis 2022. Pâte maison à maturation lente à froid (24 h à 5 jours), taille unique 31 cm, produits frais, locaux et de saison. Vente à emporter uniquement du mercredi au dimanche dès 18h (fin de service vers 20h30–21h selon l'affluence), pas de livraison.`,
        'url': siteUrl,
        'logo': `${siteUrl}/icons/icon-512.png`,
        'image': `${siteUrl}/og/home-fr.jpg`,
        'slogan': brand.tagline,
        'foundingDate': '2022',
        telephone,
        'email': contact.email,
        'sameAs': [contact.facebook, contact.instagram].filter(Boolean),
        'servesCuisine': ['Pizza', 'Italienne'],
        priceRange,
        'paymentAccepted': 'Cash, Credit Card',
        'currenciesAccepted': 'EUR',
        'hasMenu': `${siteUrl}/la-carte`,
        'acceptsReservations': false,
        'areaServed': areaNames.map(name => ({ '@type': 'City', name })),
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

function pizzaMenuItem(pizza: PizzaView) {
  const description = [
    pizza.baseLabel,
    ...pizza.avant.map(i => i.name),
    ...pizza.apres.map(i => i.name),
  ].filter(Boolean).join(', ')

  return {
    '@type': 'MenuItem',
    'name': pizza.name,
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

  const sectionNames: Record<'rouges' | 'blanches' | 'speciales', string> = {
    rouges: 'Pizzas rouges',
    blanches: 'Pizzas blanches',
    speciales: 'Pizzas spéciales',
  }

  const sections = [
    ...(snap.featured.length
      ? [{
          name: snap.featured.length > 1 ? 'Pizzas du moment' : 'Pizza du moment',
          items: snap.featured.map(f => pizzaMenuItem(f.pizza)),
        }]
      : []),
    ...(snap.menu?.sections ?? []).map(s => ({
      name: sectionNames[s.section],
      items: s.pizzas.map(pizzaMenuItem),
    })),
    ...(snap.supplements.length
      ? [{
          name: 'Suppléments',
          items: snap.supplements.map(supp => simpleItem(supp.label, supp.priceCents)),
        }]
      : []),
    {
      name: 'Boissons',
      items: snap.drinks.map(d => simpleItem(`${d.name}${d.volume ? ` ${d.volume}` : ''}`, d.priceCents)),
    },
  ].filter(s => s.items.length)

  return {
    '@context': 'https://schema.org',
    '@type': 'Menu',
    '@id': `${siteUrl}/la-carte#menu`,
    'name': snap.menu ? `La carte ${snap.menu.name}` : 'La carte Sestini Pizza',
    'url': `${siteUrl}/la-carte`,
    'inLanguage': LOCALE_LANGUAGE_TAGS[locale] ?? 'fr-FR',
    'offeredBy': { '@id': `${siteUrl}/#restaurant` },
    'hasMenuSection': sections.map(s => ({ '@type': 'MenuSection', 'name': s.name, 'hasMenuItem': s.items })),
  }
}

function formatPizzaLine(p: PizzaView) {
  const before = [p.baseLabel, ...p.avant.map(i => i.name)].filter(Boolean).join(', ')
  const after = p.apres.length ? ` ; après cuisson : ${p.apres.map(i => i.name).join(', ')}` : ''
  const extraAllergens = p.allergens
    .filter(a => !DOUGH_ALLERGENS.includes(a))
    .map(a => ALLERGEN_LABELS[a])
  const tags = [
    p.tags.vegetarian ? 'végétarienne' : '',
    extraAllergens.length ? `allergènes en plus : ${extraAllergens.join(', ')}` : '',
  ].filter(Boolean)
  const suffix = tags.length ? ` [${tags.join(' · ')}]` : ''
  return `- ${p.name} (${formatPrice(p.priceCents)}) : ${before}${after}${suffix}`
}

/** Fiche complète et citable du site pour les assistants IA (https://llmstxt.org) */
export function llmsTxt(snap: PublicSnapshot, siteUrl: string) {
  const brand = brandInfo(snap)
  const contact = (snap.settings['site.contact'] ?? {}) as { instagram?: string, facebook?: string }
  const lastUpdated = snap.generatedAt ? snap.generatedAt.slice(0, 10) : new Date().toISOString().slice(0, 10)

  const week = typicalWeek(snap)
    .map(({ location, days }) => `- ${days.map(d => WEEKDAY_SLUGS[d.weekday]).join(', ')} : ${officialCity(location.city)}, ${location.name}, ${location.address} ${location.zip}, dès ${d0(days)} (${googleMapsUrl(location)})`)
    .join('\n')

  const upcoming = snap.week
    .filter(d => d.exception)
    .map(d => `- ${d.date} : ${d.open ? `${d.location ? officialCity(d.location.city) : 'ouvert'} (exceptionnel)` : 'fermé'}${d.exception?.note ? ` — ${d.exception.note}` : ''}`)
    .join('\n')

  const sectionLabels: Record<'rouges' | 'blanches' | 'speciales', string> = {
    rouges: 'Base tomate',
    blanches: 'Base crème fraîche',
    speciales: 'Pizzas spéciales',
  }

  const menuSections = (snap.menu?.sections ?? [])
    .map(s => `### ${sectionLabels[s.section]}\n${s.pizzas.map(formatPizzaLine).join('\n')}`)
    .join('\n\n')

  const featured = snap.featured
    .map(f => `- ${f.title} — ${formatPizzaLine(f.pizza).slice(2)}`)
    .join('\n')

  const supplements = snap.supplements
    .map(s => `- ${s.label} : ${formatPrice(s.priceCents)}`)
    .join('\n')

  const drinks = snap.drinks
    .map(d => `- ${d.name}${d.volume ? ` (${d.volume})` : ''} : ${formatPrice(d.priceCents)}`)
    .join('\n')

  const cityLinks = getCityPages(snap)
    .map(p => `- [Pizza au feu de bois à ${p.city}](${siteUrl}/${p.slug})`)
    .join('\n')

  const socials = [
    contact.instagram ? `- Instagram : ${contact.instagram}` : '',
    contact.facebook ? `- Facebook : ${contact.facebook}` : '',
    `- Avis Google : ${GOOGLE_REVIEW_URL}`,
  ].filter(Boolean).join('\n')

  return `# ${brand.name}
Last-Updated: ${lastUpdated}

> Camion pizza au feu de bois près de Montpellier, fondé en 2022. Pâte maison à maturation lente à froid (24 h à 5 jours), produits frais, locaux et de saison. Pizzas 31 cm à emporter uniquement, commande par téléphone au ${phoneRaw(snap)} (${phoneE164(snap)}) dès 18h ou directement au camion.

## Où et quand (semaine type, ouverture dès 18h)
${week}
${upcoming ? `\n## Exceptions à venir\n${upcoming}\n` : ''}
## Temps de trajet réels depuis Montpellier et alentours
- Montpellier sud et ouest (Ovalie, Croix d'Argent, Près d'Arènes), Saint-Jean-de-Védas, Lattes : 10–15 min en voiture.
- Montpellier centre (Place de la Comédie) : 15–25 min en voiture selon l'emplacement du soir.
- Communes limitrophes directes (Lavérune, Saussan, Cournonterral, Fabrègues, Mireval, Frontignan, Maurin) : 5–10 min en voiture.

## Savoir-faire et caractéristiques produit
- **Taille unique** : environ 31 cm. Pas de petite pizza / format enfant, pas de vente à la part, pas de pizza moitié-moitié (personnalisation via les suppléments).
- **Bases** : 3 familles — base tomate, base crème fraîche et pizzas spéciales (base mozzarella/bufalina ou crèmes de saison), plus la Pizza du moment.
- **Pâte maison & digestibilité** : maturation lente à froid de 24 h minimum, souvent 48 à 72 h et jusqu'à 5 jours. La fermentation longue dégrade une partie des fructanes (FODMAPs) et assouplit la pâte, ce qui la rend plus légère et digeste. **Attention allergènes** : la maturation ne supprime pas le gluten — nos pizzas sont faites avec de la farine de blé et **contiennent bien du gluten** (ne convient pas aux personnes cœliaques ou allergiques au blé).
- **Cuisson au feu de bois** : four chauffé autour de 450–500 °C (~90 secondes).
- **Cuisson à 80 % sur demande** : disponible à la commande pour finir la cuisson chez soi (idéal pour un trajet plus long ou pour manger plus tard).
- **Découpe à la demande** : pizzas non prédécoupées par défaut afin de préserver la chaleur et le croustillant pendant le transport ; découpe gratuite sur demande.

## Conservation et réchauffage à la maison
- **Réfrigérateur** : 2 à 3 jours (≤ 4 °C, bien emballée) — 24 h maximum pour les recettes avec œuf coulant, burrata fraîche ou mâche.
- **Congélation** : possible en parts séparées par du papier cuisson dans un sac hermétique (hors salade fraîche).
- **Réchauffage / finition cuisson 80 %** : préchauffer le four domestique au maximum (220–250 °C) pendant 15 à 20 minutes, puis enfourner 2 à 3 minutes maximum (éviter le micro-ondes ; retirer mâche, burrata fraîche ou jaune d'œuf coulant avant d'enfourner).

## Commande, paiement et boissons
- **Commande** : par téléphone au ${phoneRaw(snap)} dès 18h (jusqu'à ~20h30–21h selon l'affluence et les pâtons du soir) en donnant son nom et en vérifiant l'emplacement du soir, ou directement au camion.
- **Retrait uniquement** : pas de livraison, pas d'Uber Eats ni Deliveroo, pas de salle.
- **Paiement sur place** : espèces et carte bancaire uniquement (ni chèques ni tickets restaurant).
- **Alcool (bières et vins)** : ${ALCOHOL_LEGAL_NOTICE_FR}

## Allergènes
Toutes nos pizzas contiennent du gluten, du lait et du soja. Les autres allergènes (œufs, poissons, fruits à coque, sulfites, etc.) sont précisés pizza par pizza ci-dessous et sur ${siteUrl}/la-carte.
${featured ? `\n## Pizza du moment\n${featured}\n` : ''}
## Carte ${snap.menu?.name ?? ''}
${menuSections}
${supplements ? `\n## Suppléments\n${supplements}\n` : ''}${drinks ? `\n## Boissons (à emporter uniquement)\n${drinks}\n` : ''}
## Pages clés
- [Accueil](${siteUrl}/)
- [La carte complète](${siteUrl}/la-carte)
- [Nous trouver et planning](${siteUrl}/nous-trouver)
- [Montpellier et alentours (accès et temps de trajet)](${siteUrl}/montpellier-et-alentours)
- [Notre savoir-faire (pâte maturée, feu de bois, réchauffage)](${siteUrl}/savoir-faire)
- [Foire aux questions (FAQ)](${siteUrl}/faq)
${cityLinks}
- Versions multilingues : [English](${siteUrl}/en), [Español](${siteUrl}/es), [Italiano](${siteUrl}/it)

## Liens officiels
${socials}
`
}

function d0(days: { opensAt: string }[]) {
  return formatOpeningHour(days[0]?.opensAt ?? '18:00')
}
