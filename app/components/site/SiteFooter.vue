<script setup lang="ts">
const { t, locale, locales } = useI18n()
const localePath = useLocalePath()
const switchLocalePath = useSwitchLocalePath()
const brand = useBrand()
const contact = useContact()
const { data } = useSite()
const reopenSignal = useState<number>('welcome-modal-reopen', () => 0)
const hasAnnouncement = computed(() => Boolean(data.value?.modal || data.value?.featured?.length))
const currentYear = new Date().getFullYear()

function changeLocale(event: Event) {
  const value = (event.target as HTMLSelectElement).value as typeof locale.value
  navigateTo(switchLocalePath(value))
}
</script>

<template>
  <SiteShareButton />
  <footer class="relative flex flex-col items-center justify-center gap-4 bg-prod-base-100 px-4 py-10 pb-[calc(5rem+env(safe-area-inset-bottom))] font-inter text-prod-primary lg:flex-row lg:items-start lg:gap-12 lg:pb-12">
    <ul class="flex flex-col items-center justify-center gap-1.5 text-center text-xs text-prod-primary/80 transition duration-150 hover:text-prod-primary md:text-sm lg:items-end lg:text-right">
      <li class="flex flex-col items-center justify-center gap-2 md:my-2 lg:items-end">
        <NuxtLink
          :to="localePath('index')"
          :aria-label="brand.name"
        >
          <SiteLogoMinify class="w-20 sm:w-24 md:w-36" />
        </NuxtLink>
        <div class="flex items-center justify-center gap-3">
          <a
            :href="contact.facebook"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Facebook"
            class="transition duration-150 hover:scale-105"
          >
            <UIcon
              name="i-simple-icons-facebook"
              class="size-6 sm:size-7 md:size-8"
            />
          </a>
          <a
            :href="contact.instagram"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Instagram"
            class="transition duration-150 hover:scale-105"
          >
            <UIcon
              name="i-simple-icons-instagram"
              class="size-6 sm:size-7 md:size-8"
            />
          </a>
        </div>
      </li>
      <li>{{ brand.name }} &#64; {{ currentYear }}</li>
      <li>
        <a
          :href="contact.phoneHref"
          :aria-label="`Appeler ${brand.name} au ${contact.phone}`"
          class="tabular-nums underline-offset-4 hover:underline"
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
        © {{ currentYear }} Tous droits réservés.
      </li>
      <li class="flex items-center gap-2">
        <NuxtLink
          :to="localePath('mentions-legales')"
          class="underline-offset-4 hover:underline"
        >
          {{ t('footer.legal') }}
        </NuxtLink>
        <template v-if="hasAnnouncement">
          <span>·</span>
          <button
            type="button"
            class="underline-offset-4 hover:text-prod-primary hover:underline"
            @click="reopenSignal++"
          >
            Voir l'annonce
          </button>
        </template>
      </li>
      <li class="flex items-center gap-2 text-xs text-prod-primary/70">
        <NuxtLink
          to="/pignan"
          class="hover:text-prod-primary hover:underline"
        >Pignan</NuxtLink>
        <span>·</span>
        <NuxtLink
          to="/vic-la-gardiole"
          class="hover:text-prod-primary hover:underline"
        >Vic-la-Gardiole</NuxtLink>
        <span>·</span>
        <NuxtLink
          to="/villeneuve-les-maguelone"
          class="hover:text-prod-primary hover:underline"
        >Villeneuve</NuxtLink>
      </li>
    </ul>

    <div
      aria-hidden="true"
      class="h-px w-24 bg-prod-primary/15 lg:h-48 lg:w-px"
    />

    <ul class="flex flex-col items-center justify-center gap-1.5 text-center text-xs text-prod-primary/80 transition duration-150 hover:text-prod-primary md:text-sm lg:items-start lg:text-left">
      <li class="mb-1 text-sm font-light uppercase tracking-wide md:text-base">
        Design and Development
      </li>
      <li>
        <strong>Maxime Tamburrini</strong> - Digital Solution Studio &#64;{{ currentYear }}
      </li>
      <li class="flex items-center gap-2.5 py-1">
        <a
          href="https://github.com/maxiim3"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="GitHub de Maxime Tamburrini"
          class="opacity-75 transition hover:opacity-100"
        >
          <UIcon
            name="i-simple-icons-github"
            class="size-4"
          />
        </a>
        <a
          href="https://www.linkedin.com/in/maximetamburrini/"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="LinkedIn de Maxime Tamburrini"
          class="opacity-75 transition hover:opacity-100"
        >
          <UIcon
            name="i-simple-icons-linkedin"
            class="size-4"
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
