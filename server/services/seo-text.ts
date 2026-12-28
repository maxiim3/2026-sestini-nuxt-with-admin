import en from '../../i18n/locales/en.json'
import es from '../../i18n/locales/es.json'
import it from '../../i18n/locales/it.json'
import { DEFAULT_LOCALE, type Locale, type MenuSection } from '../../shared/domain/constants'

/** Traductions du site, réutilisées par le serveur ; ses textes français sont écrits dans `seo.ts` */
export const SITE_MESSAGES = { en, es, it }

/** Adresses des pages traduites (`definePageMeta` de chaque page) */
export const PAGE_PATHS: Record<Locale, { home: string, menu: string, findUs: string }> = {
  fr: { home: '/', menu: '/la-carte', findUs: '/nous-trouver' },
  en: { home: '/en', menu: '/en/menu', findUs: '/en/find-us' },
  es: { home: '/es', menu: '/es/carta', findUs: '/es/encuentranos' },
  it: { home: '/it', menu: '/it/menu', findUs: '/it/dove-siamo' },
}

interface MenuText {
  title: string
  featured: string
  featuredMany: string
  sections: Record<MenuSection, string>
  supplements: string
  drinks: string
}

/** Titres de la carte dans les données structurées */
export function menuText(locale: Locale): MenuText {
  if (locale === DEFAULT_LOCALE) {
    return {
      title: 'La carte',
      featured: 'Pizza du moment',
      featuredMany: 'Pizzas du moment',
      sections: { rouges: 'Pizzas rouges', blanches: 'Pizzas blanches', speciales: 'Pizzas spéciales' },
      supplements: 'Suppléments',
      drinks: 'Boissons',
    }
  }
  const { menu } = SITE_MESSAGES[locale as keyof typeof SITE_MESSAGES]
  return {
    title: menu.title,
    featured: menu.featuredSection.single,
    featuredMany: menu.featuredSection.plural,
    sections: menu.sections,
    supplements: menu.categories.supplements,
    drinks: menu.categories.drinks,
  }
}
