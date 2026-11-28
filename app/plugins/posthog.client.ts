/**
 * Mesure d'audience PostHog, sans cookie ni stockage persistant (pas de bandeau RGPD).
 * Charge posthog-js en import dynamique uniquement si une clé est configurée, après hydratation.
 * Les clics sur les éléments [data-track] deviennent des événements (call_clicked, menu_filter_toggled…).
 */
export default defineNuxtPlugin(() => {
  const { key, host } = useRuntimeConfig().public.posthog
  if (!key) return

  const router = useRouter()
  const track = (path: string) => !path.startsWith('/atelier') && !path.startsWith('/print') && !path.startsWith('/mcp')

  const init = async () => {
    const { default: posthog } = await import('posthog-js')

    posthog.init(key, {
      api_host: host,
      persistence: 'memory',
      disable_persistence: true,
      capture_pageview: false,
      autocapture: false,
      person_profiles: 'never',
    })
    posthog.register({ site_version: 'nuxt' })

    if (track(router.currentRoute.value.path)) posthog.capture('$pageview', { site_version: 'nuxt' })
    router.afterEach((to, from) => {
      if (to.path !== from.path && track(to.path)) nextTick(() => posthog.capture('$pageview', { site_version: 'nuxt' }))
    })

    document.addEventListener('click', (e) => {
      const el = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-track]')
      if (!el || !track(router.currentRoute.value.path)) return
      const props = Object.fromEntries(
        Object.entries(el.dataset)
          .filter(([k]) => k.startsWith('track') && k !== 'track')
          .map(([k, v]) => [k.slice(5).toLowerCase(), v]),
      )
      posthog.capture(el.dataset.track!, { ...props, path: router.currentRoute.value.path, site_version: 'nuxt' })
    }, { capture: true })
  }

  onNuxtReady(() => {
    if ('requestIdleCallback' in window) {
      window.requestIdleCallback(() => {
        void init()
      }, { timeout: 2000 })
    }
    else {
      setTimeout(() => {
        void init()
      }, 1500)
    }
  })
})
