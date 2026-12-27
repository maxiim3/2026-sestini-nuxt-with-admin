import { citySlug, getCityPages, officialCity, type CityPageData } from '../../shared/domain/city'
import { ALLERGEN_LABELS, DOUGH_ALLERGENS, GOOGLE_REVIEW_URL, LANGUAGE_TAGS, type Locale } from '../../shared/domain/constants'
import { ALCOHOL_LEGAL_NOTICE_FR } from '../../shared/domain/faq'
import { LLMS_TXT_DISABLED } from '../../shared/domain/indexation'
import { parisDay } from '../../shared/domain/dates'
import { formatPrice, priceRange } from '../../shared/domain/money'
import { type ScheduleLocation, specialHours, type TypicalDay, type TypicalGroup } from '../../shared/domain/schedule'
import { translated } from '../../shared/domain/i18n'
import type { PizzaView, PublicSnapshot } from './catalog'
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
export function renderLlmsTxt(snap: PublicSnapshot, siteUrl: string, options: { indexable: boolean }): string {
  if (!options.indexable) return LLMS_TXT_DISABLED
  return llmsTxt(snap, siteUrl)
}

export function llmsTxt(snap: PublicSnapshot, siteUrl: string) {
  const brand = snap.settings['site.brand']
  const contact = snap.settings['site.contact']

  const week = snap.typicalWeek.byLocation
    .map(({ location, city, days }) => `- ${days.map(d => d.dayName).join(', ')} : ${city}, ${location.name}, ${location.address} ${location.zip}, dès ${days[0]?.openingLabel ?? '18h'} (${googleMapsUrl(location)})`)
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

  return `# ${brand.name}${snap.publishedAt ? `\nLast-Updated: ${parisDay(snap.publishedAt)}` : ''}

> Camion pizza au feu de bois près de Montpellier, fondé en 2022. Pâte maison à maturation lente à froid (24 h à 5 jours), produits frais, locaux et de saison. Pizzas 31 cm à emporter uniquement, commande par téléphone au ${contact.phone} (${snap.settings.phoneE164}) dès 18h ou directement au camion.

## Où et quand (semaine type, ouverture dès 18h)
${week}
${upcoming ? `\n## Exceptions à venir\n${upcoming}\n` : ''}
## Temps de trajet réels depuis Montpellier et alentours
- Montpellier sud et ouest (Ovalie, Croix d'Argent, Près d'Arènes), Saint-Jean-de-Védas, Lattes : 10–15 min en voiture.
- Montpellier centre (Place de la Comédie) : 15–25 min en voiture selon l'emplacement du soir.
- Communes limitrophes directes (Lavérune, Saussan, Cournonterral, Fabrègues, Mireval, Frontignan, Maurin) : 5–10 min en voiture.

## Savoir-faire et caractéristiques produit
- **Taille unique** : environ 31 cm. Pas de petite pizza / format enfant, pas de vente à la part, pas de pizza moitié-moitié (personnalisation via les suppléments).
- **Bases** : 3 familles — base tomate, base crème fraîche et pizzas spéciales (base mozzarella/bufalina ou crèmes de saison)${featured ? ', plus la Pizza du moment' : ''}.
- **Pâte maison & digestibilité** : maturation lente à froid de 24 h minimum, souvent 48 à 72 h et jusqu'à 5 jours. La fermentation longue dégrade une partie des fructanes (FODMAPs) et assouplit la pâte, ce qui la rend plus légère et digeste. **Attention allergènes** : la maturation ne supprime pas le gluten — nos pizzas sont faites avec de la farine de blé et **contiennent bien du gluten** (ne convient pas aux personnes cœliaques ou allergiques au blé).
- **Cuisson au feu de bois** : four chauffé autour de 450–500 °C (~90 secondes).
- **Cuisson à 80 % sur demande** : disponible à la commande pour finir la cuisson chez soi (idéal pour un trajet plus long ou pour manger plus tard).
- **Découpe à la demande** : pizzas non prédécoupées par défaut afin de préserver la chaleur et le croustillant pendant le transport ; découpe gratuite sur demande.

## Conservation et réchauffage à la maison
- **Réfrigérateur** : 2 à 3 jours (≤ 4 °C, bien emballée) — 24 h maximum pour les recettes avec œuf coulant, burrata fraîche ou mâche.
- **Congélation** : possible en parts séparées par du papier cuisson dans un sac hermétique (hors salade fraîche).
- **Réchauffage / finition cuisson 80 %** : préchauffer le four domestique au maximum (220–250 °C) pendant 15 à 20 minutes, puis enfourner 2 à 3 minutes maximum (éviter le micro-ondes ; retirer mâche, burrata fraîche ou jaune d'œuf coulant avant d'enfourner).

## Commande, paiement et boissons
- **Commande** : par téléphone au ${contact.phone} dès 18h (jusqu'à ~20h30–21h selon l'affluence et les pâtons du soir) en donnant son nom et en vérifiant l'emplacement du soir, ou directement au camion.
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
