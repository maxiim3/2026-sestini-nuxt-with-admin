<script setup lang="ts">
const { t } = useI18n()
const localePath = useLocalePath()
const route = useRoute()
const { brand } = useSiteSettings()

const navItems = computed(() => [
  {
    key: 'home',
    top: t('nav.home.top'),
    bottom: t('nav.home.bottom'),
    to: localePath('index'),
  },
  {
    key: 'findUs',
    top: t('nav.where.top'),
    bottom: t('nav.where.bottom'),
    to: localePath('nous-trouver'),
  },
  {
    key: 'menu',
    top: t('nav.ourMenu.top'),
    bottom: t('nav.ourMenu.bottom'),
    to: localePath('la-carte'),
  },
])
</script>

<template>
  <header class="fixed inset-x-0 top-0 z-40 w-full bg-prod-base-100/80 px-2 py-2 shadow-lg backdrop-blur-sm xs:px-8">
    <a
      href="#contenu"
      class="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-prod-primary focus:px-3 focus:py-2 focus:text-prod-primary-content"
    >{{ t('nav.skip') }}</a>

    <div class="mx-auto flex w-full max-w-4xl items-center justify-center gap-2">
      <NuxtLink
        :to="localePath('index')"
        :aria-label="brand.name"
        class="hidden shrink-0 xs:block"
      >
        <SiteLogoRounded class="w-10 fill-prod-primary md:w-12" />
      </NuxtLink>

      <nav
        class="mx-auto"
        :aria-label="t('nav.main')"
      >
        <ul class="flex items-center justify-center gap-6 text-center font-cinzel text-sm font-bold xs:gap-8 xs:text-base md:gap-12 md:text-left lg:gap-16 lg:text-lg">
          <li
            v-for="item in navItems"
            :key="item.key"
            class="group/nav relative select-none uppercase transition-colors hover:text-coconut-400"
            :class="route.path === item.to ? 'text-coconut-300' : 'text-coconut-100'"
          >
            <NuxtLink
              :to="item.to"
              class="block leading-tight"
            >
              {{ item.top }}
              <br>
              {{ item.bottom }}
            </NuxtLink>
            <span
              aria-hidden="true"
              class="absolute -bottom-[1.5px] left-0 w-full origin-left border-[0.5px] border-coconut-400 transition-all duration-300 md:-bottom-2 md:border"
              :class="route.path === item.to ? 'scale-x-100' : 'scale-x-0 group-hover/nav:scale-x-100'"
            />
          </li>
        </ul>
      </nav>

      <SiteSocialLinks
        phone-size="xs"
        source="header"
      />
    </div>
  </header>
</template>
