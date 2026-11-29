<script setup lang="ts">
const head = useLocaleHead()
await useJsonLd('restaurant')
useHead(() => ({
  htmlAttrs: { lang: head.value.htmlAttrs.lang },
  link: head.value.link,
  meta: head.value.meta,
}))
</script>

<template>
  <div class="min-h-dvh bg-prod-base-100 font-inter text-prod-primary antialiased">
    <SiteHeader />
    <SiteWelcomeModal />
    <main id="contenu">
      <slot />
    </main>
    <SiteFooter />
    <SiteCallBar />
    <SiteContestBanner />
  </div>
</template>
