type OgPage = 'home' | 'carte' | 'nous-trouver' | 'city' | 'editorial'

/**
 * Titre, description, image de partage et og:url (par page et par langue).
 * Les balises `<link rel="canonical">` et `hreflang` sont gérées exclusivement par
 * `useLocaleHead()` dans `app/layouts/default.vue` afin d'éviter tout doublon.
 */
export function usePageSeo(options: {
  title: MaybeRefOrGetter<string>
  description: MaybeRefOrGetter<string>
  og: OgPage
  /** @deprecated Conservé pour compatibilité : le canonical est géré par `useLocaleHead()` */
  canonicalPath?: MaybeRefOrGetter<string | undefined>
}) {
  const { locale } = useI18n()
  const route = useRoute()
  const site = useSiteConfig()
  const { brand } = useSiteSettings()
  const isFrOnlyOg = computed(() => options.og === 'city' || options.og === 'editorial')
  const ogSlug = computed(() => (isFrOnlyOg.value ? 'home' : options.og))
  const ogLang = computed(() => (isFrOnlyOg.value ? 'fr' : locale.value))
  const image = computed(() => `${site.url}/og/${ogSlug.value}-${ogLang.value}.jpg`)
  const ogUrl = computed(() => `${site.url}${route.path}`)

  useSeoMeta({
    title: () => toValue(options.title),
    description: () => toValue(options.description),
    ogTitle: () => toValue(options.title),
    ogDescription: () => toValue(options.description),
    ogUrl,
    ogType: 'website',
    ogSiteName: () => brand.value.name,
    ogImage: image,
    ogImageWidth: 1200,
    ogImageHeight: 630,
    ogImageAlt: () => toValue(options.title),
    twitterCard: 'summary_large_image',
    twitterImage: image,
  })
}

/** Données structurées schema.org, servies par /api/public/seo */
export function useJsonLd(kind: 'restaurant' | 'menu' | { type: 'city', slug: string }) {
  const isCity = typeof kind === 'object'
  const { locale } = useI18n()
  // Seule la carte est traduite ; les autres pages partagent la même réponse
  const menuLocale = kind === 'menu' && locale.value !== 'fr' ? locale.value : undefined
  const key = isCity ? `seo-city-${kind.slug}` : menuLocale ? `seo-${menuLocale}` : 'seo'
  const query = isCity ? { type: 'city', slug: kind.slug } : menuLocale ? { locale: menuLocale } : undefined
  const request = useFetch<Record<string, unknown>>('/api/public/seo', {
    key,
    query,
    ...publicFetchOptions(),
  })
  const field = isCity ? 'city' : kind
  useHead(() => ({
    script: request.data.value?.[field]
      ? [{ key: `ld-${isCity ? kind.slug : kind}`, type: 'application/ld+json', innerHTML: JSON.stringify(request.data.value[field]) }]
      : [],
  }))
  return request
}

/** Injecte un bloc JSON-LD calculé localement (ex. FAQPage, AboutPage, CollectionPage) */
export function useStructuredData(key: string, payload: MaybeRefOrGetter<Record<string, unknown> | undefined>) {
  useHead(() => {
    const data = toValue(payload)
    return {
      script: data
        ? [{ key: `ld-${key}`, type: 'application/ld+json', innerHTML: JSON.stringify(data) }]
        : [],
    }
  })
}
