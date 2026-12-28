<script setup lang="ts">
const { t, locale, locales } = useI18n()
const localePath = useLocalePath()
const switchLocalePath = useSwitchLocalePath()
const { brand, contact } = useSiteSettings()
const closure = useClosure()
const { data } = useSite()
const reopenSignal = useState<number>('welcome-modal-reopen', () => 0)
const hasAnnouncement = computed(() => Boolean(data.value?.modal || data.value?.featured?.length))
const currentYear = new Date().getFullYear()

function changeLocale(event: Event) {
  const value = (event.target as HTMLSelectElement).value as typeof locale.value
  // Page en français seulement : l'autre langue commence à son accueil
  navigateTo(switchLocalePath(value) || localePath('index', value))
}
</script>

<template>
  <SiteShareButton />
  <footer class="relative flex flex-col items-center justify-center gap-4 bg-prod-base-100 px-4 py-10 pb-[calc(5rem+env(safe-area-inset-bottom))] font-inter text-prod-primary lg:flex-row lg:items-start lg:gap-12 lg:pb-12">
    <ul class="flex flex-col items-center justify-center gap-1.5 text-center text-xs text-prod-primary/85 transition duration-150 md:text-sm lg:items-end lg:text-right">
      <li class="flex flex-col items-center justify-center gap-2 md:my-2 lg:items-end">
        <NuxtLink
          :to="localePath('index')"
          :aria-label="brand.name"
        >
          <SiteLogoMinify class="w-20 sm:w-24 md:w-36" />
        </NuxtLink>
        <div
          v-if="contact.facebook || contact.instagram"
          class="flex items-center justify-center gap-2"
        >
          <a
            v-if="contact.facebook"
            :href="contact.facebook"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Facebook"
            class="inline-flex size-11 items-center justify-center rounded-full text-prod-primary transition duration-150 hover:scale-105 hover:bg-prod-base-200/70"
          >
            <UIcon
              name="i-simple-icons-facebook"
              class="size-6 sm:size-7"
            />
          </a>
          <a
            v-if="contact.instagram"
            :href="contact.instagram"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Instagram"
            class="inline-flex size-11 items-center justify-center rounded-full text-prod-primary transition duration-150 hover:scale-105 hover:bg-prod-base-200/70"
          >
            <UIcon
              name="i-simple-icons-instagram"
              class="size-6 sm:size-7"
            />
          </a>
        </div>
      </li>
      <li>{{ brand.name }} &#64; {{ currentYear }}</li>
      <li v-if="!closure">
        <a
          :href="contact.phoneHref"
          :aria-label="t('nav.callBrand', { brand: brand.name, phone: contact.phone })"
          class="inline-flex min-h-6 items-center tabular-nums underline-offset-4 hover:underline"
          data-track="call_clicked"
          data-track-source="footer"
        >
          {{ contact.phone }}
        </a>
      </li>
      <li v-if="contact.company">
        {{ contact.company }}
      </li>
      <li class="py-1">
        © {{ currentYear }} {{ t('footer.rights') }}
      </li>
      <li class="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 lg:justify-end">
        <NuxtLink
          :to="localePath('mentions-legales')"
          class="inline-flex min-h-6 items-center underline-offset-4 hover:underline"
        >
          {{ t('footer.legal') }}
        </NuxtLink>
        <template v-if="hasAnnouncement">
          <span aria-hidden="true">·</span>
          <button
            type="button"
            class="inline-flex min-h-6 items-center underline-offset-4 hover:text-prod-primary hover:underline"
            @click="reopenSignal++"
          >
            {{ t('footer.announcement') }}
          </button>
        </template>
      </li>
      <li class="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs text-prod-primary/80 lg:justify-end">
        <NuxtLink
          to="/savoir-faire"
          class="inline-flex min-h-6 items-center underline-offset-4 hover:text-prod-primary hover:underline"
        >{{ t('footer.craft') }}</NuxtLink>
        <span aria-hidden="true">·</span>
        <NuxtLink
          to="/faq"
          class="inline-flex min-h-6 items-center underline-offset-4 hover:text-prod-primary hover:underline"
        >{{ t('footer.faq') }}</NuxtLink>
        <span aria-hidden="true">·</span>
        <NuxtLink
          to="/montpellier-et-alentours"
          class="inline-flex min-h-6 items-center underline-offset-4 hover:text-prod-primary hover:underline"
        >{{ t('footer.surroundings') }}</NuxtLink>
      </li>
      <li class="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs text-prod-primary/80 lg:justify-end">
        <NuxtLink
          to="/pignan"
          class="inline-flex min-h-6 items-center underline-offset-4 hover:text-prod-primary hover:underline"
        >Pignan</NuxtLink>
        <span aria-hidden="true">·</span>
        <NuxtLink
          to="/vic-la-gardiole"
          class="inline-flex min-h-6 items-center underline-offset-4 hover:text-prod-primary hover:underline"
        >Vic-la-Gardiole</NuxtLink>
        <span aria-hidden="true">·</span>
        <NuxtLink
          to="/villeneuve-les-maguelone"
          class="inline-flex min-h-6 items-center underline-offset-4 hover:text-prod-primary hover:underline"
        >Villeneuve-lès-Maguelone</NuxtLink>
      </li>
    </ul>

    <div
      aria-hidden="true"
      class="h-px w-24 bg-prod-primary/15 lg:h-48 lg:w-px"
    />

    <ul class="flex flex-col items-center justify-center gap-1.5 text-center text-xs text-prod-primary/85 transition duration-150 md:text-sm lg:items-start lg:text-left">
      <li
        lang="en"
        class="mb-1 text-sm font-light uppercase tracking-wide md:text-base"
      >
        Design and Development
      </li>
      <li>
        <strong>Maxime Tamburrini</strong> - Digital Solution Studio &#64;{{ currentYear }}
      </li>
      <li class="flex items-center gap-1 py-1">
        <a
          href="https://github.com/maxiim3"
          target="_blank"
          rel="noopener noreferrer"
          :aria-label="t('footer.profile', { network: 'GitHub', name: 'Maxime Tamburrini' })"
          class="inline-flex size-10 items-center justify-center rounded-full text-prod-primary/80 transition hover:bg-prod-base-200/70 hover:text-prod-primary"
        >
          <UIcon
            name="i-simple-icons-github"
            class="size-5"
          />
        </a>
        <a
          href="https://www.linkedin.com/in/maximetamburrini/"
          target="_blank"
          rel="noopener noreferrer"
          :aria-label="t('footer.profile', { network: 'LinkedIn', name: 'Maxime Tamburrini' })"
          class="inline-flex size-10 items-center justify-center rounded-full text-prod-primary/80 transition hover:bg-prod-base-200/70 hover:text-prod-primary"
        >
          <UIcon
            name="i-simple-icons-linkedin"
            class="size-5"
          />
        </a>
      </li>
      <li class="pt-1">
        <label class="inline-flex items-center gap-2 text-xs">
          <span>{{ t('nav.language') }}</span>
          <select
            :value="locale"
            class="rounded border border-prod-primary/25 bg-prod-base-200 px-2 py-1 text-prod-primary"
            @change="changeLocale"
          >
            <option
              v-for="l in locales"
              :key="l.code"
              :value="l.code"
            >{{ l.name }}</option>
          </select>
        </label>
      </li>
    </ul>
  </footer>
</template>
