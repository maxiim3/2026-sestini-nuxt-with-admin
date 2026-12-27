<script setup lang="ts">
import type { NuxtError } from '#app'
import { DEFAULT_BRAND } from '~~/shared/domain/brand'

/** Page autonome : ni gabarit ni appel au serveur, qui peuvent être la cause de l'erreur */
const props = defineProps<{ error: NuxtError }>()
const { t } = useI18n()
const head = useLocaleHead({ seo: false })

const kind = computed(() => (props.error.statusCode === 404 ? 'notFound' : 'server'))

useHead(() => ({
  title: `${t(`error.${kind.value}.title`)} · ${DEFAULT_BRAND.name}`,
  htmlAttrs: { lang: head.value.htmlAttrs.lang },
  meta: [{ name: 'robots', content: 'noindex' }],
}))
</script>

<template>
  <main class="flex min-h-dvh flex-col items-center justify-center gap-6 bg-prod-base-100 px-4 py-16 text-center font-inter text-prod-primary antialiased">
    <SiteLogoMainLogo
      role="img"
      :aria-label="DEFAULT_BRAND.name"
      class="w-40 sm:w-56"
    />
    <SiteProdSectionTitle as="h1">
      {{ t(`error.${kind}.title`) }}
    </SiteProdSectionTitle>
    <p class="max-w-xl text-base text-prod-primary/90 md:text-lg">
      {{ t(`error.${kind}.text`) }}
    </p>
    <nav
      :aria-label="t('nav.main')"
      class="flex w-full flex-col items-center justify-center gap-3 md:w-auto md:flex-row"
    >
      <SiteProdActionButton
        href="/la-carte"
        variant="primary"
        icon="i-lucide-utensils"
      >
        {{ t('nav.seeMenu.top') }}
        <br>
        {{ t('nav.seeMenu.bottom') }}
      </SiteProdActionButton>
      <SiteProdActionButton
        href="/nous-trouver"
        icon="i-lucide-map-pin"
      >
        {{ t('nav.where.top') }}
        <br>
        {{ t('nav.where.bottom') }}
      </SiteProdActionButton>
      <SiteProdActionButton
        href="/"
        icon="i-lucide-house"
      >
        {{ t('nav.home.top') }}
        <br>
        {{ t('nav.home.bottom') }}
      </SiteProdActionButton>
    </nav>
  </main>
</template>
