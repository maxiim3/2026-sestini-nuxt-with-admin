import { ALLERGEN_LABELS, type Allergen, type Locale, type MenuSection } from '../../shared/domain/constants'
import { ALCOHOL_LEGAL_NOTICE_FR } from '../../shared/domain/faq'
import { SITE_MESSAGES } from './seo-text'

/** Textes de `/llms.txt` et de ses versions traduites ; `llmsTxt` (seo.ts) les assemble dans le même ordre */
export interface LlmsText {
  /** Deux-points, avec l'espace que demande la langue */
  colon: string
  intro: (phone: string, e164: string) => string
  week: string
  from: (hour: string) => string
  exceptions: string
  exceptional: string
  open: string
  closed: string
  travel: { title: string, lines: string[] }
  product: { title: string, lines: (featured: boolean) => string[] }
  storage: { title: string, lines: string[] }
  order: { title: string, lines: (phone: string) => string[] }
  allergens: { title: string, text: (menuUrl: string) => string, labels: Record<Allergen, string>, extra: string }
  featured: string
  menu: string
  sections: Record<MenuSection, string>
  afterBaking: string
  vegetarian: string
  supplements: string
  drinks: string
  pages: {
    title: string
    home: string
    menu: string
    findUs: string
    surroundings: string
    craft: string
    faq: string
    city: (city: string) => string
    versions: string
    thisFile: string
  }
  links: string
  reviews: string
}

export const LLMS_TEXT: Record<Locale, LlmsText> = {
  fr: {
    colon: ' :',
    intro: (phone, e164) => `Camion pizza au feu de bois près de Montpellier, fondé en 2022. Pâte maison à maturation lente à froid (24 h à 5 jours), produits frais, locaux et de saison. Pizzas 31 cm à emporter uniquement, commande par téléphone au ${phone} (${e164}) dès 18h ou directement au camion.`,
    week: 'Où et quand (semaine type, ouverture dès 18h)',
    from: hour => `dès ${hour}`,
    exceptions: 'Exceptions à venir',
    exceptional: 'exceptionnel',
    open: 'ouvert',
    closed: 'fermé',
    travel: {
      title: 'Temps de trajet réels depuis Montpellier et alentours',
      lines: [
        'Montpellier sud et ouest (Ovalie, Croix d\'Argent, Près d\'Arènes), Saint-Jean-de-Védas, Lattes : 10–15 min en voiture.',
        'Montpellier centre (Place de la Comédie) : 15–25 min en voiture selon l\'emplacement du soir.',
        'Communes limitrophes directes (Lavérune, Saussan, Cournonterral, Fabrègues, Mireval, Frontignan, Maurin) : 5–10 min en voiture.',
      ],
    },
    product: {
      title: 'Savoir-faire et caractéristiques produit',
      lines: featured => [
        '**Taille unique** : environ 31 cm. Pas de petite pizza / format enfant, pas de vente à la part, pas de pizza moitié-moitié (personnalisation via les suppléments).',
        `**Bases** : 3 familles — base tomate, base crème fraîche et pizzas spéciales (base mozzarella/bufalina ou crèmes de saison)${featured ? ', plus la Pizza du moment' : ''}.`,
        '**Pâte maison & digestibilité** : maturation lente à froid de 24 h minimum, souvent 48 à 72 h et jusqu\'à 5 jours. La fermentation longue dégrade une partie des fructanes (FODMAPs) et assouplit la pâte, ce qui la rend plus légère et digeste. **Attention allergènes** : la maturation ne supprime pas le gluten — nos pizzas sont faites avec de la farine de blé et **contiennent bien du gluten** (ne convient pas aux personnes cœliaques ou allergiques au blé).',
        '**Cuisson au feu de bois** : four chauffé autour de 450–500 °C (~90 secondes).',
        '**Cuisson à 80 % sur demande** : disponible à la commande pour finir la cuisson chez soi (idéal pour un trajet plus long ou pour manger plus tard).',
        '**Découpe à la demande** : pizzas non prédécoupées par défaut afin de préserver la chaleur et le croustillant pendant le transport ; découpe gratuite sur demande.',
      ],
    },
    storage: {
      title: 'Conservation et réchauffage à la maison',
      lines: [
        '**Réfrigérateur** : 2 à 3 jours (≤ 4 °C, bien emballée) — 24 h maximum pour les recettes avec œuf coulant, burrata fraîche ou mâche.',
        '**Congélation** : possible en parts séparées par du papier cuisson dans un sac hermétique (hors salade fraîche).',
        '**Réchauffage / finition cuisson 80 %** : préchauffer le four domestique au maximum (220–250 °C) pendant 15 à 20 minutes, puis enfourner 2 à 3 minutes maximum (éviter le micro-ondes ; retirer mâche, burrata fraîche ou jaune d\'œuf coulant avant d\'enfourner).',
      ],
    },
    order: {
      title: 'Commande, paiement et boissons',
      lines: phone => [
        `**Commande** : par téléphone au ${phone} dès 18h (jusqu'à ~20h30–21h selon l'affluence et les pâtons du soir) en donnant son nom et en vérifiant l'emplacement du soir, ou directement au camion.`,
        '**Retrait uniquement** : pas de livraison, pas d\'Uber Eats ni Deliveroo, pas de salle.',
        '**Paiement sur place** : espèces et carte bancaire uniquement (ni chèques ni tickets restaurant).',
        `**Alcool (bières et vins)** : ${ALCOHOL_LEGAL_NOTICE_FR}`,
      ],
    },
    allergens: {
      title: 'Allergènes',
      text: url => `Toutes nos pizzas contiennent du gluten, du lait et du soja. Les autres allergènes (œufs, poissons, fruits à coque, sulfites, etc.) sont précisés pizza par pizza ci-dessous et sur ${url}.`,
      labels: ALLERGEN_LABELS,
      extra: 'allergènes en plus',
    },
    featured: 'Pizza du moment',
    menu: 'Carte',
    sections: { rouges: 'Base tomate', blanches: 'Base crème fraîche', speciales: 'Pizzas spéciales' },
    afterBaking: 'après cuisson',
    vegetarian: 'végétarienne',
    supplements: 'Suppléments',
    drinks: 'Boissons (à emporter uniquement)',
    pages: {
      title: 'Pages clés',
      home: 'Accueil',
      menu: 'La carte complète',
      findUs: 'Nous trouver et planning',
      surroundings: 'Montpellier et alentours (accès et temps de trajet)',
      craft: 'Notre savoir-faire (pâte maturée, feu de bois, réchauffage)',
      faq: 'Foire aux questions (FAQ)',
      city: city => `Pizza au feu de bois à ${city}`,
      versions: 'Versions multilingues',
      thisFile: 'Ce fichier dans une autre langue',
    },
    links: 'Liens officiels',
    reviews: 'Avis Google',
  },
  en: {
    colon: ':',
    intro: (phone, e164) => `Wood-fired pizza truck near Montpellier, France. Homemade dough, slowly cold-matured (24 hours to 5 days), fresh, local, seasonal produce. 31 cm pizzas, takeaway only. Order by phone on ${phone} (${e164}) from 18:00, or directly at the truck.`,
    week: 'Where and when (typical week, opening from 18:00)',
    from: hour => `from ${hour}`,
    exceptions: 'Upcoming exceptions',
    exceptional: 'one-off',
    open: 'open',
    closed: 'closed',
    travel: {
      title: 'Actual travel times from Montpellier and surroundings',
      lines: [
        'South and west Montpellier (Ovalie, Croix d\'Argent, Près d\'Arènes), Saint-Jean-de-Védas, Lattes: 10–15 min by car.',
        'Montpellier city centre (Place de la Comédie): 15–25 min by car, depending on the evening\'s location.',
        'Neighbouring towns (Lavérune, Saussan, Cournonterral, Fabrègues, Mireval, Frontignan, Maurin): 5–10 min by car.',
      ],
    },
    product: {
      title: 'Craft and product details',
      lines: featured => [
        '**One size**: about 31 cm. No small or children\'s pizza, no pizza by the slice, no half-and-half (customise with extras).',
        `**Bases**: 3 families — tomato base, crème fraîche base and special pizzas (mozzarella/bufalina base or seasonal creams)${featured ? ', plus the Pizza of the moment' : ''}.`,
        '**Homemade dough & digestibility**: slow cold maturation of at least 24 hours, often 48 to 72 hours and up to 5 days. Long fermentation breaks down some of the fructans (FODMAPs) and relaxes the dough, which makes it lighter and easier to digest. **Allergen warning**: maturation does not remove gluten — our pizzas are made with wheat flour and **do contain gluten** (not suitable for people with coeliac disease or a wheat allergy).',
        '**Wood-fired baking**: oven heated to around 450–500 °C (~90 seconds).',
        '**80% baked on request**: ask when ordering, to finish baking at home (ideal for a longer drive or to eat later).',
        '**Sliced on request**: pizzas are not pre-sliced by default, to keep them hot and crisp on the way home; slicing is free on request.',
      ],
    },
    storage: {
      title: 'Storing and reheating at home',
      lines: [
        '**Fridge**: 2 to 3 days (≤ 4 °C, well wrapped) — 24 hours at most for recipes with runny egg, fresh burrata or lamb\'s lettuce.',
        '**Freezing**: possible in slices separated by baking paper in an airtight bag (without fresh salad).',
        '**Reheating / finishing an 80% baked pizza**: preheat a home oven to its maximum (220–250 °C) for 15 to 20 minutes, then bake for 2 to 3 minutes at most (avoid the microwave; remove lamb\'s lettuce, fresh burrata or runny egg yolk before baking).',
      ],
    },
    order: {
      title: 'Ordering, payment and drinks',
      lines: phone => [
        `**Ordering**: by phone on ${phone} from 18:00 (until ~20:30–21:00 depending on demand and the evening's dough), giving your name and checking the evening's location, or directly at the truck.`,
        '**Collection only**: no delivery, no Uber Eats or Deliveroo, no dining room.',
        '**Payment on site**: cash and bank card only (no cheques or meal vouchers).',
        `**Alcohol (beers and wines)**: ${SITE_MESSAGES.en.menu.alcoholNotice}`,
      ],
    },
    allergens: {
      title: 'Allergens',
      text: url => `All our pizzas contain gluten, milk and soy. Other allergens (eggs, fish, tree nuts, sulphites, etc.) are listed pizza by pizza below and on ${url}.`,
      labels: SITE_MESSAGES.en.allergens,
      extra: 'other allergens',
    },
    featured: 'Pizza of the moment',
    menu: 'Menu',
    sections: SITE_MESSAGES.en.menu.sections,
    afterBaking: 'after baking',
    vegetarian: 'vegetarian',
    supplements: 'Extras',
    drinks: 'Drinks (takeaway only)',
    pages: {
      title: 'Key pages',
      home: 'Home',
      menu: 'Full menu',
      findUs: 'Find us and schedule',
      surroundings: 'Montpellier and surroundings (access and travel times, in French)',
      craft: 'Our craft (matured dough, wood fire, reheating, in French)',
      faq: 'Frequently asked questions (in French)',
      city: city => `Wood-fired pizza in ${city} (in French)`,
      versions: 'Site in other languages',
      thisFile: 'This file in another language',
    },
    links: 'Official links',
    reviews: 'Google reviews',
  },
  es: {
    colon: ':',
    intro: (phone, e164) => `Camión de pizzas al horno de leña cerca de Montpellier, Francia. Masa casera de maduración lenta en frío (de 24 horas a 5 días), productos frescos, locales y de temporada. Pizzas de 31 cm solo para llevar. Pedidos por teléfono al ${phone} (${e164}) desde las 18:00, o directamente en el camión.`,
    week: 'Dónde y cuándo (semana habitual, apertura desde las 18:00)',
    from: hour => `desde las ${hour}`,
    exceptions: 'Próximas excepciones',
    exceptional: 'excepcional',
    open: 'abierto',
    closed: 'cerrado',
    travel: {
      title: 'Tiempos de trayecto reales desde Montpellier y alrededores',
      lines: [
        'Sur y oeste de Montpellier (Ovalie, Croix d\'Argent, Près d\'Arènes), Saint-Jean-de-Védas, Lattes: 10–15 min en coche.',
        'Centro de Montpellier (Place de la Comédie): 15–25 min en coche, según la ubicación de la noche.',
        'Municipios vecinos (Lavérune, Saussan, Cournonterral, Fabrègues, Mireval, Frontignan, Maurin): 5–10 min en coche.',
      ],
    },
    product: {
      title: 'Saber hacer y características del producto',
      lines: featured => [
        '**Tamaño único**: unos 31 cm. No hay pizza pequeña ni infantil, ni venta por porciones, ni pizza mitad y mitad (se personaliza con los extras).',
        `**Bases**: 3 familias — base de tomate, base de crema fresca y pizzas especiales (base de mozzarella/bufalina o cremas de temporada)${featured ? ', además de la Pizza del momento' : ''}.`,
        '**Masa casera y digestibilidad**: maduración lenta en frío de 24 horas como mínimo, a menudo de 48 a 72 horas y hasta 5 días. La fermentación larga degrada una parte de los fructanos (FODMAP) y relaja la masa, lo que la hace más ligera y digestiva. **Atención, alérgenos**: la maduración no elimina el gluten — nuestras pizzas se hacen con harina de trigo y **sí contienen gluten** (no aptas para personas celíacas o alérgicas al trigo).',
        '**Cocción al horno de leña**: horno a unos 450–500 °C (~90 segundos).',
        '**Cocción al 80 % bajo petición**: disponible al hacer el pedido, para terminar la cocción en casa (ideal para un trayecto más largo o para comer más tarde).',
        '**Corte bajo petición**: por defecto las pizzas no se cortan, para conservar el calor y el crujiente durante el trayecto; el corte es gratuito si se pide.',
      ],
    },
    storage: {
      title: 'Conservación y recalentamiento en casa',
      lines: [
        '**Frigorífico**: de 2 a 3 días (≤ 4 °C, bien envuelta) — 24 horas como máximo para las recetas con huevo líquido, burrata fresca o canónigos.',
        '**Congelación**: posible en porciones separadas con papel de horno, en una bolsa hermética (sin ensalada fresca).',
        '**Recalentar / terminar una cocción al 80 %**: precalentar el horno doméstico al máximo (220–250 °C) de 15 a 20 minutos y hornear 2 o 3 minutos como máximo (evitar el microondas; retirar los canónigos, la burrata fresca o la yema líquida antes de hornear).',
      ],
    },
    order: {
      title: 'Pedidos, pago y bebidas',
      lines: phone => [
        `**Pedidos**: por teléfono al ${phone} desde las 18:00 (hasta las ~20:30–21:00 según la afluencia y la masa de la noche), indicando su nombre y comprobando la ubicación de la noche, o directamente en el camión.`,
        '**Solo recogida**: sin entrega a domicilio, sin Uber Eats ni Deliveroo, sin sala.',
        '**Pago en el sitio**: solo efectivo y tarjeta bancaria (ni cheques ni tickets restaurante).',
        `**Alcohol (cervezas y vinos)**: ${SITE_MESSAGES.es.menu.alcoholNotice}`,
      ],
    },
    allergens: {
      title: 'Alérgenos',
      text: url => `Todas nuestras pizzas contienen gluten, leche y soja. Los demás alérgenos (huevos, pescado, frutos de cáscara, sulfitos, etc.) se indican pizza por pizza más abajo y en ${url}.`,
      labels: SITE_MESSAGES.es.allergens,
      extra: 'otros alérgenos',
    },
    featured: 'Pizza del momento',
    menu: 'Carta',
    sections: SITE_MESSAGES.es.menu.sections,
    afterBaking: 'tras la cocción',
    vegetarian: 'vegetariana',
    supplements: 'Extras',
    drinks: 'Bebidas (solo para llevar)',
    pages: {
      title: 'Páginas principales',
      home: 'Inicio',
      menu: 'La carta completa',
      findUs: 'Dónde estamos y calendario',
      surroundings: 'Montpellier y alrededores (acceso y tiempos de trayecto, en francés)',
      craft: 'Nuestro saber hacer (masa madurada, horno de leña, recalentamiento, en francés)',
      faq: 'Preguntas frecuentes (en francés)',
      city: city => `Pizza al horno de leña en ${city} (en francés)`,
      versions: 'El sitio en otros idiomas',
      thisFile: 'Este archivo en otro idioma',
    },
    links: 'Enlaces oficiales',
    reviews: 'Reseñas de Google',
  },
  it: {
    colon: ':',
    intro: (phone, e164) => `Furgone delle pizze al forno a legna vicino a Montpellier, in Francia. Impasto fatto in casa a lenta maturazione a freddo (da 24 ore a 5 giorni), prodotti freschi, locali e di stagione. Pizze da 31 cm solo da asporto. Ordini al telefono al ${phone} (${e164}) dalle 18:00, o direttamente al furgone.`,
    week: 'Dove e quando (settimana tipo, apertura dalle 18:00)',
    from: hour => `dalle ${hour}`,
    exceptions: 'Prossime eccezioni',
    exceptional: 'straordinario',
    open: 'aperto',
    closed: 'chiuso',
    travel: {
      title: 'Tempi di percorrenza reali da Montpellier e dintorni',
      lines: [
        'Montpellier sud e ovest (Ovalie, Croix d\'Argent, Près d\'Arènes), Saint-Jean-de-Védas, Lattes: 10–15 min in auto.',
        'Centro di Montpellier (Place de la Comédie): 15–25 min in auto, secondo il posto della sera.',
        'Comuni confinanti (Lavérune, Saussan, Cournonterral, Fabrègues, Mireval, Frontignan, Maurin): 5–10 min in auto.',
      ],
    },
    product: {
      title: 'Saper fare e caratteristiche del prodotto',
      lines: featured => [
        '**Misura unica**: circa 31 cm. Niente pizza piccola o per bambini, niente vendita al trancio, niente pizza metà e metà (si personalizza con le aggiunte).',
        `**Basi**: 3 famiglie — base pomodoro, base panna e pizze speciali (base mozzarella/bufalina o creme di stagione)${featured ? ', più la Pizza del momento' : ''}.`,
        '**Impasto fatto in casa e digeribilità**: lenta maturazione a freddo di almeno 24 ore, spesso da 48 a 72 ore e fino a 5 giorni. La lunga fermentazione scompone una parte dei fruttani (FODMAP) e rilassa l\'impasto, rendendolo più leggero e digeribile. **Attenzione, allergeni**: la maturazione non elimina il glutine — le nostre pizze sono fatte con farina di grano e **contengono glutine** (non adatte a persone celiache o allergiche al grano).',
        '**Cottura nel forno a legna**: forno a circa 450–500 °C (~90 secondi).',
        '**Cottura all\'80 % su richiesta**: disponibile al momento dell\'ordine, per finire la cottura a casa (ideale per un tragitto più lungo o per mangiare più tardi).',
        '**Taglio su richiesta**: di norma le pizze non sono pretagliate, per conservare il calore e la croccantezza durante il trasporto; il taglio è gratuito su richiesta.',
      ],
    },
    storage: {
      title: 'Conservazione e riscaldamento a casa',
      lines: [
        '**Frigorifero**: da 2 a 3 giorni (≤ 4 °C, ben avvolta) — 24 ore al massimo per le ricette con uovo morbido, burrata fresca o valeriana.',
        '**Congelamento**: possibile a fette separate da carta da forno in un sacchetto ermetico (senza insalata fresca).',
        '**Riscaldare / finire una cottura all\'80 %**: preriscaldare il forno di casa al massimo (220–250 °C) per 15–20 minuti, poi infornare per 2–3 minuti al massimo (evitare il microonde; togliere valeriana, burrata fresca o tuorlo morbido prima di infornare).',
      ],
    },
    order: {
      title: 'Ordini, pagamento e bevande',
      lines: phone => [
        `**Ordini**: al telefono al ${phone} dalle 18:00 (fino alle ~20:30–21:00 secondo l'affluenza e gli impasti della sera), indicando il proprio nome e controllando il posto della sera, o direttamente al furgone.`,
        '**Solo ritiro**: niente consegna, niente Uber Eats né Deliveroo, niente sala.',
        '**Pagamento sul posto**: solo contanti e carta bancaria (né assegni né buoni pasto).',
        `**Alcolici (birre e vini)**: ${SITE_MESSAGES.it.menu.alcoholNotice}`,
      ],
    },
    allergens: {
      title: 'Allergeni',
      text: url => `Tutte le nostre pizze contengono glutine, latte e soia. Gli altri allergeni (uova, pesce, frutta a guscio, solfiti, ecc.) sono indicati pizza per pizza qui sotto e su ${url}.`,
      labels: SITE_MESSAGES.it.allergens,
      extra: 'altri allergeni',
    },
    featured: 'Pizza del momento',
    menu: 'Menù',
    sections: SITE_MESSAGES.it.menu.sections,
    afterBaking: 'dopo la cottura',
    vegetarian: 'vegetariana',
    supplements: 'Aggiunte',
    drinks: 'Bevande (solo da asporto)',
    pages: {
      title: 'Pagine principali',
      home: 'Pagina iniziale',
      menu: 'Il menù completo',
      findUs: 'Dove siamo e calendario',
      surroundings: 'Montpellier e dintorni (accesso e tempi di percorrenza, in francese)',
      craft: 'Il nostro saper fare (impasto maturato, forno a legna, riscaldamento, in francese)',
      faq: 'Domande frequenti (in francese)',
      city: city => `Pizza al forno a legna a ${city} (in francese)`,
      versions: 'Il sito in altre lingue',
      thisFile: 'Questo file in un\'altra lingua',
    },
    links: 'Link ufficiali',
    reviews: 'Recensioni Google',
  },
}
