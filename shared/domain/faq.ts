import { DEFAULT_BRAND } from './brand'

export type FaqCategoryId = 'commande' | 'pate-cuisson' | 'conservation' | 'boissons-paiement'

export interface FaqItem {
  id: string
  question: string
  answer: string
}

export interface FaqCategory {
  id: FaqCategoryId
  title: string
  subtitle: string
  icon: string
  items: FaqItem[]
}

export interface FaqContext {
  brandName?: string
  phone?: string
  priceRange?: string
  /** Une pizza du moment est en ligne */
  hasFeatured?: boolean
}

export const ALCOHOL_LEGAL_NOTICE_FR = 'Vente à emporter uniquement — consommation d\'alcool sur place interdite (petite licence à emporter, art. L3331-3 CSP). Vente d\'alcool interdite aux mineurs (art. L3342-1). L\'abus d\'alcool est dangereux pour la santé, à consommer avec modération (art. L3323-4).'

export const GOOGLE_REVIEW_URL = 'https://g.page/r/CStzPiF6WEp3EAE/review'

/** Catégories et questions/réponses fact-checkées (pâte, FODMAPs/gluten, cuisson 80 %, réchauffage, CSP) */
export function getFaqCategories(ctx: FaqContext = {}): FaqCategory[] {
  const brand = ctx.brandName || DEFAULT_BRAND.name
  const phone = ctx.phone || '07 88 52 91 78'
  const priceNote = ctx.priceRange
    ? ` Les pizzas de la carte actuelle sont proposées de ${ctx.priceRange}.`
    : ''
  const featuredNote = ctx.hasFeatured ? ', sans oublier la Pizza du moment renouvelée régulièrement' : ''

  return [
    {
      id: 'commande',
      title: 'Commande, horaires et déplacements',
      subtitle: 'Comment réserver, quand appeler et comment venir au camion',
      icon: 'i-lucide-phone',
      items: [
        {
          id: 'comment-commander',
          question: `Comment commander une pizza chez ${brand} ?`,
          answer: `Appelez le ${phone} dès 18h (et en général jusqu'à 20h30–21h selon l'affluence et notre stock de pâtons du soir). Indiquez-nous votre nom et pensez à vérifier l'emplacement du jour sur la page Nous trouver avant de vous déplacer. Vous pouvez aussi commander directement au camion, mais l'appel reste vivement conseillé, en particulier le vendredi et le samedi.`,
        },
        {
          id: 'livraison-sur-place',
          question: 'Faites-vous de la livraison (Uber Eats, Deliveroo) ou du service sur place ?',
          answer: `Non, ${brand} propose la vente à emporter uniquement, avec retrait au camion. Nous ne travaillons ni avec Uber Eats ni avec Deliveroo et ne disposons pas de salle, afin de préserver la qualité de nos pizzas tout juste sorties du four à bois et nos prix justes.`,
        },
        {
          id: 'trajets-montpellier',
          question: 'À combien de temps êtes-vous de Montpellier en voiture ?',
          answer: 'Selon le soir de la semaine (Pignan, Vic-la-Gardiole ou Villeneuve-lès-Maguelone), comptez 10 à 15 minutes depuis les quartiers sud et ouest de Montpellier (Ovalie, Croix d\'Argent, Près d\'Arènes), Saint-Jean-de-Védas et Lattes, 15 à 25 minutes depuis le centre-ville (Comédie), et 5 à 10 minutes depuis les communes limitrophes (Lavérune, Saussan, Fabrègues, Cournonterral, Mireval, Frontignan, Maurin).',
        },
        {
          id: 'depuis-quand',
          question: `Depuis quand existe le camion ${brand} ?`,
          answer: `Créé en 2022, le camion ${brand} parcourt depuis près de cinq ans le sud-ouest de Montpellier avec son four au feu de bois, une carte courte de saison et des ingrédients sourcés auprès de producteurs locaux et italiens.`,
        },
      ],
    },
    {
      id: 'pate-cuisson',
      title: 'Pâte, cuisson, tailles et allergènes',
      subtitle: 'Maturation lente à froid, four à bois, format 31 cm et transparence gluten',
      icon: 'i-lucide-flame',
      items: [
        {
          id: 'pate-digestibilite-gluten',
          question: 'Pourquoi votre pâte maturée est-elle plus digeste ? Contient-elle du gluten ?',
          answer: 'Notre pâte maison repose au froid au minimum 24 heures, le plus souvent 48 à 72 heures et jusqu\'à 5 jours selon la saison. Cette maturation lente à basse température permet aux enzymes naturelles de la farine et aux levures de dégrader une partie des glucides fermentescibles (fructanes / FODMAPs, souvent responsables des ballonnements) et d\'assouplir la pâte, pour une pizza aérienne et plus légère à digérer. Important allergènes : cette maturation ne supprime pas le gluten. Nos pizzas sont préparées avec de la farine de blé et contiennent bien du gluten (ainsi que du lait et du soja) ; elles ne conviennent pas aux personnes atteintes de la maladie cœliaque ou d\'une allergie au blé.',
        },
        {
          id: 'taille-moitie-part',
          question: 'Quelle est la taille des pizzas ? Faites-vous des petites pizzas, des parts ou des moitié-moitié ?',
          answer: `Toutes nos pizzas sont façonnées en taille unique d'environ 31 cm (une généreuse pizza individuelle ou à partager selon l'appétit). Nous ne proposons ni format enfant / petite taille, ni vente à la part, ni pizza moitié-moitié : chaque recette a son équilibre d'humidité et de cuisson au feu de bois. Vous pouvez en revanche personnaliser votre pizza avec nos suppléments.${priceNote}`,
        },
        {
          id: 'bases-carte',
          question: 'Quelles bases de pizzas proposez-vous ?',
          answer: `Notre carte saisonnière s'articule autour de trois familles : les pizzas base tomate, les pizzas base crème fraîche et les pizzas spéciales (base mozzarella, bufalina ou crèmes maison de saison comme le potimarron ou les champignons)${featuredNote}.`,
        },
        {
          id: 'cuisson-80',
          question: 'Comment sont cuites les pizzas ? Proposez-vous la cuisson à 80 % ?',
          answer: 'Nos pizzas sont cuites au feu de bois dans un four chauffé autour de 450 à 500 °C, en environ 90 secondes. Si vous avez un trajet un peu long ou souhaitez manger plus tard dans la soirée, demandez une cuisson à 80 % au moment de commander : la pâte est saisie au feu de bois et il vous suffira de la terminer 2 à 3 minutes dans votre four domestique très chaud.',
        },
      ],
    },
    {
      id: 'conservation',
      title: 'Découpe, conservation et réchauffage',
      subtitle: 'Retrouver tout le croustillant du feu de bois chez vous',
      icon: 'i-lucide-utensils',
      items: [
        {
          id: 'decoupe-demande',
          question: 'Les pizzas sont-elles coupées d\'office ?',
          answer: 'Non, par défaut nos pizzas ne sont pas prédécoupées : une pizza entière conserve mieux sa chaleur dans le carton et empêche la sauce ou l\'huile de s\'infiltrer par les tranches et de détremper la pâte pendant le transport. Si vous la dégustez tout de suite ou en extérieur, demandez-nous simplement de la couper à la commande ou au retrait.',
        },
        {
          id: 'rechauffage-four',
          question: 'Comment bien réchauffer une pizza (ou finir une cuisson à 80 %) chez soi ?',
          answer: 'Préchauffez votre four domestique au maximum (220 à 250 °C) pendant 15 à 20 minutes, idéalement avec la grille ou la plaque à l\'intérieur. Glissez ensuite la pizza pour 2 à 3 minutes maximum : ce choc thermique court redonne le croustillant sans dessécher la pâte (évitez le micro-ondes et les fours tièdes). Pensez à retirer avant d\'enfourner les garnitures froides délicates ajoutées après cuisson (mâche, burrata fraîche, jaune d\'œuf coulant).',
        },
        {
          id: 'conservation-frigo-congelation',
          question: 'Combien de temps peut-on conserver une pizza au réfrigérateur ou la congeler ?',
          answer: 'Une pizza refroidie se conserve 2 à 3 jours au réfrigérateur (≤ 4 °C, bien emballée dans un contenant hermétique ou un film alimentaire) — plutôt 24 heures maximum pour les recettes garnies après cuisson d\'ingrédients très frais (œuf coulant, burrata, mâche). Vous pouvez également la congeler en parts séparées par du papier cuisson dans un sac hermétique (hors salade fraîche), puis la passer directement au four très chaud (230–250 °C) quelques minutes.',
        },
      ],
    },
    {
      id: 'boissons-paiement',
      title: 'Boissons, alcool et paiement',
      subtitle: 'Moyens de règlement et réglementation vente à emporter',
      icon: 'i-lucide-credit-card',
      items: [
        {
          id: 'moyens-paiement',
          question: 'Quels moyens de paiement acceptez-vous au camion ?',
          answer: 'Le règlement s\'effectue sur place au retrait, en espèces ou par carte bancaire. Nous n\'acceptons ni les chèques ni les titres-restaurant (tickets restaurant).',
        },
        {
          id: 'boissons-alcool-loi',
          question: 'Proposez-vous des bières et du vin ? Peut-on les consommer sur place ?',
          answer: `Oui, nous proposons des eaux, softs, bières artisanales/italiennes et vins locaux à la bouteille (rouge et rosé). En revanche, toutes les boissons sont vendues à emporter uniquement : conformément à la petite licence à emporter (article L3331-3 du Code de la santé publique), la consommation d'alcool devant ou autour du camion est interdite. La vente d'alcool est strictement interdite aux mineurs (article L3342-1 CSP). L'abus d'alcool est dangereux pour la santé, à consommer avec modération (article L3323-4 CSP).`,
        },
      ],
    },
  ]
}

export function getAllFaqItems(ctx: FaqContext = {}): FaqItem[] {
  return getFaqCategories(ctx).flatMap(category => category.items)
}

/** Données structurées Schema.org FAQPage pour la page /faq */
export function faqPageJsonLd(siteUrl: string, ctx: FaqContext = {}) {
  const items = getAllFaqItems(ctx)
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    '@id': `${siteUrl}/faq#faq`,
    'url': `${siteUrl}/faq`,
    'inLanguage': 'fr-FR',
    'isPartOf': { '@id': `${siteUrl}/#website` },
    'about': { '@id': `${siteUrl}/#restaurant` },
    'mainEntity': items.map(({ question, answer }) => ({
      '@type': 'Question',
      'name': question,
      'acceptedAnswer': {
        '@type': 'Answer',
        'text': answer,
      },
    })),
  }
}
