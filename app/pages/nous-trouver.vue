<script setup lang="ts">
import { citySlug, officialCity } from '~~/shared/domain/city'
import { WEEKDAY_SLUGS, type Weekday } from '~~/shared/domain/constants'

definePageMeta({
  i18n: { paths: { fr: '/nous-trouver', en: '/find-us', es: '/encuentranos', it: '/dove-siamo' } },
})

const { t } = useI18n()
const { hour, date, tr } = useLocalized()
const { data, status } = await useSite()
const route = useRoute()
const router = useRouter()
const { brand, contact } = useSiteSettings()

usePageSeo({
  title: () => t('findUs.seoTitle', { brand: brand.value.name }),
  description: () => t('findUs.seoDescription', { brand: brand.value.name, phone: contact.value.phone }),
  og: 'nous-trouver',
  canonicalPath: '/nous-trouver',
})

const { closure, nextOpening, regularDays: typicalDays } = useSchedule()
/** `daySlug` reste en français dans toutes les langues : il sert aux adresses `?day=` et à l'audience */
const regularDays = computed(() => typicalDays.value.map(day => ({ ...day, daySlug: WEEKDAY_SLUGS[day.weekday] })))

const todayWeekday = computed(() => data.value?.tonight.today.weekday as Weekday | undefined)
const selectedSlug = ref<string>('')

watch([regularDays, () => route.query.day, todayWeekday, closure, nextOpening], ([list, queryDay, wd, activeCl, next]) => {
  const fromQuery = typeof queryDay === 'string' ? list.find(d => d.daySlug === queryDay) : undefined
  if (fromQuery) {
    selectedSlug.value = fromQuery.daySlug
    return
  }
  const existing = list.find(d => d.daySlug === selectedSlug.value)
  if (existing) return
  const preferredWeekday = activeCl ? next?.weekday : wd
  const preferred = preferredWeekday ? list.find(d => d.weekday === preferredWeekday) : undefined
  selectedSlug.value = preferred?.daySlug ?? list[0]?.daySlug ?? ''
}, { immediate: true })

const selectedDay = computed(() => regularDays.value.find(d => d.daySlug === selectedSlug.value) ?? regularDays.value[0])

function selectDay(daySlug: string) {
  selectedSlug.value = daySlug
  router.replace({ query: { ...route.query, day: daySlug } })
}

/** Planning détaillé sur les 14 prochains jours (sans jamais afficher d'heure de fermeture) */
const showExtended = ref(false)
const upcomingOpenDays = computed(() => (data.value?.week ?? []).filter(d => d && d.open && d.location))
const listedDays = computed(() => (showExtended.value ? upcomingOpenDays.value : upcomingOpenDays.value.slice(0, 5)))
</script>

<template>
  <div class="flex min-h-screen flex-col items-center gap-3 bg-prod-primary px-4 pb-16 pt-24 font-inter text-prod-primary-content sm:gap-5 md:pt-32">
    <SiteProdSectionTitle
      as="h1"
      light
    >
      {{ t('findUs.title') }}
    </SiteProdSectionTitle>

    <p class="mx-4 max-w-2xl text-center text-base md:text-lg">
      {{ t('findUs.intro') }}
    </p>

    <aside
      v-if="closure"
      :aria-label="t('tonight.closure')"
      class="w-full max-w-2xl [--focus-ring:var(--color-coconut-300)] border-y border-[#f9efd9]/15 border-l-2 border-l-[#e0aa3e] bg-[#141718] px-5 py-4 text-left text-prod-primary"
    >
      <p class="text-xs font-semibold uppercase tracking-[0.12em] text-[#e0aa3e]">
        {{ t('tonight.closure') }}
      </p>
      <p class="mt-1 font-cinzel text-base font-bold uppercase text-coconut-200 sm:text-lg">
        {{ closure.title }}
      </p>
      <p
        v-if="closure.note"
        class="mt-1 text-sm text-prod-primary/85"
      >
        {{ closure.note }}
      </p>
      <i18n-t
        v-if="nextOpening"
        keypath="tonight.reopeningOn"
        scope="global"
        tag="p"
        class="mt-2 text-sm text-prod-primary/90"
      >
        <template #day>
          {{ nextOpening.labelInSentence }}
        </template>
        <template #time>
          {{ nextOpening.openingLabel }}
        </template>
        <template #city>
          <NuxtLink
            :to="`/${nextOpening.citySlug}`"
            class="font-semibold text-[#e0aa3e] underline decoration-[#e0aa3e]/50 underline-offset-4 hover:text-coconut-100"
          >
            {{ nextOpening.city }}
          </NuxtLink>
        </template>
      </i18n-t>
    </aside>

    <Icon
      name="i-lucide-clock"
      aria-hidden="true"
      class="size-7 text-prod-base-100/75"
    />

    <article class="flex w-full max-w-4xl flex-col items-center gap-6">
      <p class="text-center text-xs">
        {{ t('findUs.selectDay') }}
      </p>

      <section
        :aria-label="t('findUs.openDays')"
        class="mx-2 flex flex-wrap items-center justify-center gap-3 sm:gap-4"
      >
        <button
          v-for="(item, idx) in regularDays"
          :key="item.daySlug"
          type="button"
          :aria-pressed="selectedDay?.daySlug === item.daySlug"
          :aria-label="selectedDay?.daySlug === item.daySlug ? t('findUs.daySelected', { day: item.dayName }) : t('findUs.dayChoice', { day: item.dayName })"
          class="prod-pop select-none rounded-lg border border-prod-base-100 px-3 py-2 text-sm font-semibold uppercase transition-colors xs:text-base md:text-lg"
          :class="selectedDay?.daySlug === item.daySlug ? 'cursor-default bg-prod-base-100 text-prod-primary' : 'bg-transparent text-prod-base-100 hover:bg-prod-base-200 hover:text-prod-primary'"
          :style="{ animationDelay: `${idx * 60}ms` }"
          data-track="location_day_selected"
          :data-track-day="item.daySlug"
          @click="selectDay(item.daySlug)"
        >
          {{ item.dayName }}
        </button>
      </section>

      <SiteLoadingLogoSpin
        v-if="status === 'pending' && !selectedDay"
        dark
        class="my-8"
      />

      <template v-if="selectedDay">
        <ul class="w-full max-w-2xl border-y border-neutral-800 py-4 text-center text-base uppercase md:text-lg">
          <li
            v-if="selectedDay.location.name"
            class="font-semibold"
          >
            {{ selectedDay.location.name }}
          </li>
          <li>{{ selectedDay.location.address }}</li>
          <li>{{ selectedDay.location.zip }} {{ selectedDay.city }}</li>
          <li class="mt-1 font-semibold text-prod-accent">
            {{ t('tonight.fromStart', { time: selectedDay.openingLabel }) }}
          </li>
        </ul>

        <div
          v-if="!closure"
          class="flex w-full flex-col items-center justify-center gap-3 md:w-auto md:flex-row"
        >
          <SiteProdActionButton
            :href="contact.phoneHref"
            variant="primary"
            icon="i-lucide-phone"
            track="call_clicked"
            placement="nous-trouver"
          >
            {{ t('nav.call') }}
            <br>
            {{ contact.phone }}
          </SiteProdActionButton>

          <SiteProdActionButton
            :href="directionsUrl(selectedDay.location)"
            variant="secondary"
            icon="i-lucide-navigation"
            track="maps_clicked"
            placement="nous-trouver"
            :city="selectedDay.city"
            external
          >
            {{ t('tonight.itinerary') }}
            <br>
            Google Maps
          </SiteProdActionButton>
        </div>

        <p
          v-if="!closure"
          class="text-center text-xs"
        >
          {{ t('findUs.mapsHint') }}
        </p>

        <div class="aspect-square w-full max-w-4xl overflow-hidden rounded-lg border border-prod-base-100/20 bg-prod-base-300/20 md:aspect-[16/10]">
          <iframe
            :key="selectedDay.location.id"
            :src="osmEmbedUrl(selectedDay.location)"
            :title="t('findUs.mapTitle', { place: selectedDay.city })"
            class="size-full border-0"
            loading="lazy"
          />
        </div>
      </template>
    </article>

    <!-- Planning détaillé rendu côté serveur -->
    <section
      aria-labelledby="horaires-semaine"
      class="mt-8 w-full max-w-xl text-center"
    >
      <h2
        id="horaires-semaine"
        class="mb-3 font-cinzel text-lg font-semibold uppercase md:text-xl"
      >
        {{ t('findUs.weekHours') }}
      </h2>

      <ol class="flex flex-col gap-2 text-sm md:text-base">
        <li
          v-for="d in listedDays"
          :key="d.date"
          class="border-b border-prod-base-100/15 py-2"
        >
          <span class="font-semibold capitalize">{{ date(d.date, { weekday: 'long', day: 'numeric', month: 'short' }) }}</span>
          {{ t('findUs.dayFrom', { time: hour(d.opensAt) }) }}
          <NuxtLink
            v-if="d.location"
            :to="`/${citySlug(d.location.city)}`"
            class="font-medium underline-offset-4 hover:underline"
          >
            {{ officialCity(d.location.city) }}
          </NuxtLink>
          <template v-if="d.location?.name">
            , {{ d.location.name }}
          </template>
          <template v-if="d.location">
            , {{ d.location.address }}
          </template>
          <span
            v-if="d.exception?.note"
            class="ml-1 font-semibold text-prod-accent"
          >({{ tr(d.exception, 'note') }})</span>
        </li>
      </ol>

      <button
        v-if="upcomingOpenDays.length > 5"
        type="button"
        class="mt-4 inline-flex items-center rounded-full border border-prod-base-100/35 px-4 py-2 text-xs font-semibold uppercase tracking-wide transition hover:bg-prod-base-100 hover:text-prod-primary"
        @click="showExtended = !showExtended"
      >
        {{ showExtended ? t('findUs.less') : t('findUs.more') }}
      </button>
    </section>
  </div>
</template>
