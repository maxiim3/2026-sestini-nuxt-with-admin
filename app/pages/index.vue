<script setup lang="ts">
import NeonCraftAndReviews from '~/components/home-neon/NeonCraftAndReviews.vue'
import NeonEmailClub from '~/components/home-neon/NeonEmailClub.vue'
import NeonFeaturedPizza from '~/components/home-neon/NeonFeaturedPizza.vue'
import NeonHero from '~/components/home-neon/NeonHero.vue'
import NeonOrderAndPwa from '~/components/home-neon/NeonOrderAndPwa.vue'
import NeonQuickMenu from '~/components/home-neon/NeonQuickMenu.vue'

const { t } = useI18n()
const { data } = await useSite()
const contact = useContact()

usePageSeo({
  title: () => `Sestini Pizza · ${t('brand.tagline')}, ${t('brand.area')}`,
  description: () => `${t('brand.pitch')} ${t('tonight.orderByPhone')}.`,
  og: 'home',
})

const features = computed(() =>
  ((data.value?.settings ?? {}) as Record<string, { featuredOnHome?: boolean } | undefined>)['site.features'] ?? {},
)

/** La pizza du moment mise en avant sur l'accueil */
const featured = computed(() =>
  features.value.featuredOnHome === false
    ? null
    : data.value?.featured.find(f => f.showOnHome) ?? null,
)

const week = computed(() => (data.value?.week ?? []).slice(0, 7))
</script>

<template>
  <div class="neon-page">
    <NeonHero
      :tonight="data?.tonight"
      :week="week"
      :phone="contact.phone"
      :phone-href="contact.phoneHref"
    />

    <NeonFeaturedPizza
      v-if="featured"
      :featured="featured"
      :phone="contact.phone"
      :phone-href="contact.phoneHref"
    />

    <NeonQuickMenu :menu="data?.menu ?? null" />

    <NeonEmailClub />

    <NeonCraftAndReviews />

    <NeonOrderAndPwa
      :phone="contact.phone"
      :phone-href="contact.phoneHref"
    />
  </div>
</template>
