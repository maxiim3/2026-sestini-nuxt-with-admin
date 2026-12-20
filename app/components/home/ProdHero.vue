<script setup lang="ts">
const { data } = useSite()
const brand = useBrand()
const contact = useContact()
const { t, locale } = useI18n()
const closure = computed(() => data.value?.closure ?? null)
</script>

<template>
  <section class="relative flex min-h-screen w-full flex-col items-center justify-center overflow-hidden bg-prod-base-100 px-4 pb-14 pt-24 text-prod-primary md:pt-28">
    <picture class="pointer-events-none absolute inset-0 size-full">
      <source
        type="image/avif"
        srcset="/images/accueil-four-640.avif 640w, /images/accueil-four-1024.avif 1024w, /images/accueil-four-1600.avif 1600w"
        sizes="100vw"
      >
      <source
        type="image/webp"
        srcset="/images/accueil-four-640.webp 640w, /images/accueil-four-1024.webp 1024w, /images/accueil-four-1600.webp 1600w"
        sizes="100vw"
      >
      <img
        src="/images/accueil-four.jpg"
        alt=""
        width="2000"
        height="1335"
        fetchpriority="high"
        decoding="async"
        class="size-full object-cover object-[65%_60%] opacity-50 md:object-center"
      >
    </picture>
    <div
      aria-hidden="true"
      class="absolute inset-0 bg-gradient-to-b from-prod-base-100/75 via-prod-base-100/45 to-prod-base-100/95"
    />

    <div class="relative z-10 mx-auto flex max-w-4xl flex-col items-center gap-6 text-center md:gap-8">
      <SiteLogoMainLogo
        role="img"
        :aria-label="brand.name"
        class="w-48 sm:w-64 md:w-80"
      />

      <h1 class="font-cinzel text-2xl font-semibold uppercase tracking-wide text-prod-primary sm:text-3xl md:text-4xl">
        {{ locale === 'fr' ? 'La pizza au feu de bois à emporter' : `${t('home.heroTitleStart')} ${t('home.heroTitleMiddle')} ${t('home.heroTitleEnd')}` }}
      </h1>

      <p class="max-w-xl text-base text-prod-primary/90 sm:text-lg">
        {{ locale === 'fr' ? 'Du mardi au samedi dès 18h près de Montpellier : Pignan, Vic-la-Gardiole et Villeneuve-lès-Maguelone.' : t('home.heroLead') }}
      </p>

      <SiteTonightBanner
        placement="hero"
        show-city-link
      />

      <div class="flex w-full flex-col items-center justify-center gap-3 md:w-auto md:flex-row">
        <SiteProdActionButton
          v-if="!closure"
          :href="contact.phoneHref"
          variant="primary"
          icon="i-lucide-phone"
          track="call_clicked"
          placement="hero"
        >
          Appeler
          <br>
          {{ contact.phone }}
        </SiteProdActionButton>

        <SiteProdActionButton
          href="#ce-soir"
          variant="secondary"
          icon="i-lucide-map-pin"
          track="home_where_clicked"
          placement="hero"
        >
          <template v-if="closure">
            Nos
            <br>
            emplacements
          </template>
          <template v-else>
            Nous trouver
            <br>
            ce soir
          </template>
        </SiteProdActionButton>

        <SiteProdActionButton
          href="/la-carte"
          variant="secondary"
          icon="i-lucide-utensils"
          track="home_menu_clicked"
          placement="hero"
        >
          Voir
          <br>
          la carte
        </SiteProdActionButton>
      </div>
    </div>
  </section>
</template>
