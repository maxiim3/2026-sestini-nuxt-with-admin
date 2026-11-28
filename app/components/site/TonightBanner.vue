<script setup lang="ts">
import { citySlug, formatOpeningHour, officialCity } from '~~/shared/domain/city'
import { WEEKDAY_SLUGS, type Weekday } from '~~/shared/domain/constants'
import { addDays } from '~~/shared/domain/dates'

const props = withDefaults(defineProps<{
  placement: string
  showCityLink?: boolean
}>(), {
  showCityLink: false,
})

const { data } = useSite()
const brand = useBrand()
const contact = useContact()

const nextOpening = computed(() => {
  const tonight = data.value?.tonight
  if (!tonight) return null

  const { today, status, next } = tonight
  if (today.open && today.location && status !== 'closed-now') {
    return { day: today, label: 'Ce soir' }
  }
  if (!next || !next.location) return null

  const tomorrow = addDays(today.date, 1)
  const dayName = WEEKDAY_SLUGS[next.weekday as Weekday]
  const label = next.date === tomorrow ? 'Demain soir' : `${dayName.charAt(0).toUpperCase()}${dayName.slice(1)} soir`
  return { day: next, label }
})

const city = computed(() => (nextOpening.value?.day.location ? officialCity(nextOpening.value.day.location.city) : ''))
const dayName = computed(() => (nextOpening.value ? WEEKDAY_SLUGS[nextOpening.value.day.weekday as Weekday] : ''))
const openingLabel = computed(() => formatOpeningHour(nextOpening.value?.day.opensAt ?? '18:00'))
</script>

<template>
  <aside
    v-if="nextOpening && nextOpening.day.location"
    aria-label="Emplacement du camion ce soir"
    class="flex w-full max-w-2xl flex-col gap-3 rounded-xl border border-prod-primary/25 bg-prod-base-200/90 px-4 py-3 text-left text-prod-primary shadow-md backdrop-blur-sm md:flex-row md:items-center md:justify-between md:gap-4"
  >
    <div class="min-w-0 flex-1">
      <p class="font-cinzel text-sm font-semibold uppercase tracking-wide text-coconut-200 sm:text-base">
        {{ nextOpening.label }}, le camion est à {{ city }}
      </p>
      <p class="mt-0.5 text-xs text-prod-primary/90 sm:text-sm">
        <span class="font-semibold capitalize">{{ dayName }}</span> dès {{ openingLabel }}
        <template v-if="nextOpening.day.location.name">
          · {{ nextOpening.day.location.name }}
        </template>,
        {{ nextOpening.day.location.address }}
      </p>
      <NuxtLink
        v-if="showCityLink"
        :to="`/${citySlug(nextOpening.day.location.city)}`"
        class="mt-1 inline-block text-xs font-medium text-coconut-300 underline underline-offset-4 hover:text-coconut-100"
      >
        Infos et horaires à {{ city }}
      </NuxtLink>
    </div>

    <div class="flex shrink-0 items-center gap-2">
      <a
        :href="directionsUrl(nextOpening.day.location)"
        target="_blank"
        rel="noopener noreferrer"
        :aria-label="`Itinéraire Google Maps vers ${city}`"
        class="inline-flex min-h-[44px] flex-1 touch-manipulation items-center justify-center gap-1.5 rounded-full border border-prod-primary/40 bg-prod-base-100 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-prod-primary transition hover:border-prod-primary hover:bg-prod-base-300 active:scale-95 md:flex-initial"
        data-track="directions_clicked"
        :data-track-placement="props.placement"
        :data-track-city="city"
      >
        <Icon
          name="i-lucide-navigation"
          aria-hidden="true"
          class="size-4 shrink-0"
        />
        <span>Itinéraire</span>
      </a>
      <a
        :href="contact.phoneHref"
        :aria-label="`Appeler ${brand.name} au ${contact.phone}`"
        class="inline-flex min-h-[44px] flex-1 touch-manipulation items-center justify-center gap-1.5 rounded-full bg-prod-warning px-4 py-2 text-xs font-semibold uppercase tracking-wide text-prod-primary transition hover:brightness-110 active:scale-95 md:flex-initial"
        data-track="call_clicked"
        :data-track-source="props.placement"
      >
        <Icon
          name="i-lucide-phone"
          aria-hidden="true"
          class="size-4 shrink-0"
        />
        <span>Appeler</span>
      </a>
    </div>
  </aside>
</template>
