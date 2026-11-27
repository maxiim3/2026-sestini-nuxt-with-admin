<script setup lang="ts">
await useSite()
const brand = useBrand()

usePageSeo({
  title: () => `${brand.value.name}, pizzas au feu de bois à emporter près de Montpellier`,
  description: () => `Camion pizza au feu de bois près de Montpellier, produits frais, locaux. À emporter mercredi–dimanche soir à Pignan, Vic-la-Gardiole, Villeneuve-lès-Maguelone.`,
  og: 'home',
  canonicalPath: '/',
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
