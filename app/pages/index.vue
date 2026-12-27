<script setup lang="ts">
await useSite()
const { brand } = useSiteSettings()
const { t, locale } = useI18n()

usePageSeo({
  title: () => t('home.seoTitle', { brand: brand.value.name }),
  description: () => t('home.seoDescription'),
  og: 'home',
  canonicalPath: () => (locale.value === 'fr' ? '/' : `/${locale.value}`),
})
</script>

<template>
  <div>
    <HomeProdHero />
    <HomeProdTonightSection />
    <HomeProdHowToOrder />
    <HomeProdGoogleReviews />
    <HomeProdWhySestini />
    <HomeProdFinalCta />
  </div>
</template>
