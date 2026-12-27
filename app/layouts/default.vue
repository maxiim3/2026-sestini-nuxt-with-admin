<script setup lang="ts">
import { isContestFeatureEnabled } from '~~/shared/domain/contest'

const head = useLocaleHead()
const contestEnabled = isContestFeatureEnabled(useRuntimeConfig().public.features?.contest)
await Promise.all([useSite(), useJsonLd('restaurant')])
useHead(() => ({
  htmlAttrs: { lang: head.value.htmlAttrs.lang },
  link: head.value.link,
  meta: head.value.meta,
}))
</script>

<template>
  <div class="min-h-dvh bg-prod-base-100 font-inter text-prod-primary antialiased">
    <SiteHeader />
    <SiteIntroRebrand />
    <SiteWelcomeModal />
    <main id="contenu">
      <slot />
    </main>
    <SiteFooter />
    <SiteCallBar />
    <SiteContestBanner v-if="contestEnabled" />
  </div>
</template>
