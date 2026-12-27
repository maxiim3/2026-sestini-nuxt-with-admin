import { DEFAULT_SETTINGS, parseSettings } from '~~/shared/domain/settings'

/**
 * Options communes aux lectures publiques. Au rendu serveur, un premier échec suffit :
 * sinon chaque nouvel essai et chaque composant attendrait la base à son tour.
 */
export function publicFetchOptions() {
  return {
    dedupe: 'defer' as const,
    immediate: !(import.meta.server && useNuxtApp().payload._errors.site),
    retry: import.meta.server ? 0 as const : undefined,
  }
}

/** Instantané public du site (carte, horaires, modale…), partagé par toutes les pages */
export function useSite() {
  return useFetch('/api/public/site', {
    key: 'site',
    ...publicFetchOptions(),
    // Le service worker peut rendre une réponse d'une version précédente du site
    transform: site => ({ ...site, settings: parseSettings(site.settings) }),
  })
}

export type Site = NonNullable<Awaited<ReturnType<typeof useSite>>['data']['value']>
export type SitePizza = NonNullable<Site['menu']>['sections'][number]['pizzas'][number]
export type SiteDay = Site['week'][number]

/** Fermeture exceptionnelle en cours : toute action « Appeler » ou « Itinéraire » se masque (ADR-0001 §5) */
export function useClosure() {
  const { data } = useSite()
  return computed(() => data.value?.closure ?? null)
}

/** Réglages typés du site (`site.*`), par défaut tant que l'instantané n'est pas chargé */
export function useSiteSettings() {
  const { data } = useSite()
  const settings = computed(() => data.value?.settings ?? DEFAULT_SETTINGS)
  return {
    brand: computed(() => settings.value['site.brand']),
    contact: computed(() => ({ ...settings.value['site.contact'], phoneHref: `tel:${settings.value.phoneE164}` })),
    features: computed(() => settings.value['site.features']),
  }
}
