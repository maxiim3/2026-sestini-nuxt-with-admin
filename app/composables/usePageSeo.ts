type OgPage = 'home' | 'carte' | 'nous-trouver' | 'city'

/** Titre, description, image de partage (par page et par langue) et URL canonique */
export function usePageSeo(options: {
  title: MaybeRefOrGetter<string>
  description: MaybeRefOrGetter<string>
  og: OgPage
  canonicalPath?: MaybeRefOrGetter<string | undefined>
}) {
  const { locale } = useI18n()
  const site = useSiteConfig()
  const brand = useBrand()
  const ogSlug = computed(() => (options.og === 'city' ? 'home' : options.og))
  const ogLang = computed(() => (options.og === 'city' ? 'fr' : locale.value))
  const image = computed(() => `${site.url}/og/${ogSlug.value}-${ogLang.value}.jpg`)
  const canonicalUrl = computed(() => {
    const path = toValue(options.canonicalPath)
    return path ? `${site.url}${path}` : undefined
  })

  useSeoMeta({
    title: () => toValue(options.title),
    description: () => toValue(options.description),
    ogTitle: () => toValue(options.title),
    ogDescription: () => toValue(options.description),
    ogType: 'website',
    ogSiteName: () => brand.value.name,
    ogImage: image,
    ogImageWidth: 1200,
    ogImageHeight: 630,
    ogImageAlt: () => toValue(options.title),
    twitterCard: 'summary_large_image',
    twitterImage: image,
  })

  useHead(() => ({
    link: canonicalUrl.value ? [{ rel: 'canonical', href: canonicalUrl.value }] : [],
  }))
}

/** Données structurées schema.org, servies par /api/public/seo */
export function useJsonLd(kind: 'restaurant' | 'menu' | { type: 'city', slug: string }) {
  const isCity = typeof kind === 'object'
  const key = isCity ? `seo-city-${kind.slug}` : 'seo'
  const query = isCity ? { type: 'city', slug: kind.slug } : undefined
  const request = useFetch<Record<string, unknown>>('/api/public/seo', {
    key,
    query,
    dedupe: 'defer',
  })
  const field = isCity ? 'city' : kind
  useHead(() => ({
    script: request.data.value?.[field]
      ? [{ key: `ld-${isCity ? kind.slug : kind}`, type: 'application/ld+json', innerHTML: JSON.stringify(request.data.value[field]) }]
      : [],
  }))
  return request
}
