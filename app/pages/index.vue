<script setup lang="ts">
await useSite()
const brand = useBrand()
const { t, locale } = useI18n()

usePageSeo({
  title: () => (locale.value === 'fr' ? `${brand.value.name}, pizzas au feu de bois à emporter près de Montpellier` : `${brand.value.name} · ${t('brand.tagline')}, ${t('brand.area')}`),
  description: () => (locale.value === 'fr' ? 'Camion pizza au feu de bois près de Montpellier, produits frais, locaux. À emporter mercredi–dimanche soir à Pignan, Vic-la-Gardiole, Villeneuve-lès-Maguelone.' : `${t('brand.pitch')} ${t('tonight.orderByPhone')}.`),
  og: 'home',
  canonicalPath: () => (locale.value === 'fr' ? '/' : `/${locale.value}`),
})
</script>

<template>
  <div>
    <SiteWelcomeModal />
    <HomeProdHero />
    <HomeProdTonightSection />
    <HomeProdHowToOrder />
    <HomeProdGoogleReviews />
    <HomeProdWhySestini />
    <HomeProdFinalCta />
  </div>
</template>
