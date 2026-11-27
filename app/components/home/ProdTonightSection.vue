<script setup lang="ts">
import { citySlug, formatOpeningHour, officialCity } from '~~/shared/domain/city'
import { WEEKDAY_SLUGS, type Weekday } from '~~/shared/domain/constants'
import { addDays } from '~~/shared/domain/dates'

const { data } = useSite()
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
  const label = next.date === tomorrow ? 'Demain soir' : `${dayName} soir`
  return { day: next, label }
})

const nextCity = computed(() => (nextOpening.value?.day.location ? officialCity(nextOpening.value.day.location.city) : ''))
const nextCityPath = computed(() => (nextOpening.value?.day.location ? `/${citySlug(nextOpening.value.day.location.city)}` : '/nous-trouver'))

/** Semaine type ordonnée du lundi au dimanche, ne gardant que les jours ouverts */
const regularOpenDays = computed(() => {
  const byWeekday = new Map<Weekday, NonNullable<typeof data.value>['week'][number]>()
  for (const day of data.value?.week ?? []) {
    if (!day || !day.open || !day.location || day.exception) continue
    const wd = day.weekday as Weekday
    if (!byWeekday.has(wd)) byWeekday.set(wd, day)
  }
  return [...byWeekday.entries()]
    .sort(([a], [b]) => a - b)
    .map(([weekday, day]) => ({
      weekday,
      dayName: WEEKDAY_SLUGS[weekday],
      location: day!.location!,
      openingLabel: formatOpeningHour(day!.opensAt ?? '18:00'),
    }))
})

const closedDaysText = computed(() => {
  const openSet = new Set(regularOpenDays.value.map(d => d.weekday))
  const closed = ([1, 2, 3, 4, 5, 6, 7] as Weekday[]).filter(w => !openSet.has(w)).map(w => `le ${WEEKDAY_SLUGS[w]}`)
  if (!closed.length) return ''
  if (closed.length === 1) return `Fermé ${closed[0]}.`
  return `Fermé ${closed.slice(0, -1).join(', ')} et ${closed.at(-1)}.`
})
</script>

<template>
  <section
    id="ce-soir"
    aria-labelledby="ce-soir-title"
    class="scroll-mt-20 bg-prod-primary px-4 py-16 text-prod-primary-content md:py-24"
  >
    <div class="mx-auto flex max-w-4xl flex-col items-center gap-8 text-center">
      <SiteProdSectionTitle
        id="ce-soir-title"
        light
      >
        Où nous trouver ?
      </SiteProdSectionTitle>

      <p class="mx-4 text-center text-base md:text-lg">
        Vente à emporter uniquement, à retirer sur place.
      </p>

      <div
        v-if="nextOpening?.day.location"
        class="w-full"
      >
        <p class="text-sm font-semibold uppercase text-prod-accent">
          {{ nextOpening.label }}
        </p>
        <p class="font-cinzel text-xl font-bold uppercase md:text-2xl">
          <NuxtLink
            :to="nextCityPath"
            class="underline-offset-4 hover:underline"
          >
            {{ nextCity }}
          </NuxtLink>
        </p>
        <ul class="mt-4 border-y border-neutral-800 py-3 text-center text-base uppercase md:text-lg">
          <li v-if="nextOpening.day.location.name">
            {{ nextOpening.day.location.name }}
          </li>
          <li>{{ nextOpening.day.location.address }}</li>
          <li>{{ nextOpening.day.location.zip }} {{ nextCity }}</li>
          <li class="font-semibold text-prod-accent">
            Dès {{ formatOpeningHour(nextOpening.day.opensAt ?? '18:00') }}
          </li>
        </ul>
      </div>

      <div class="flex w-full flex-col items-center justify-center gap-3 md:w-auto md:flex-row">
        <SiteProdActionButton
          :href="contact.phoneHref"
          variant="primary"
          icon="i-lucide-phone"
          track="call_clicked"
          placement="ce-soir"
        >
          Appeler
          <br>
          {{ contact.phone }}
        </SiteProdActionButton>

        <SiteProdActionButton
          v-if="nextOpening?.day.location"
          :href="directionsUrl(nextOpening.day.location)"
          variant="secondary"
          icon="i-lucide-navigation"
          track="home_directions_clicked"
          placement="ce-soir"
          :city="nextCity"
          external
        >
          Itinéraire
          <br>
          Google Maps
        </SiteProdActionButton>
      </div>

      <div class="w-full">
        <p class="text-center text-2xs sm:text-xs">
          Nos emplacements de la semaine
        </p>
        <ul class="mt-4 flex flex-wrap items-stretch justify-center gap-3">
          <li
            v-for="item in regularOpenDays"
            :key="item.weekday"
          >
            <NuxtLink
              :to="`/${citySlug(item.location.city)}`"
              class="flex h-full w-36 select-none flex-col items-center justify-center rounded-lg border border-prod-base-100 px-3 py-2 transition-colors hover:bg-prod-base-200 hover:text-prod-primary"
              :class="nextOpening?.day.weekday === item.weekday ? 'bg-prod-base-100 text-prod-primary' : ''"
              data-track="home_planning_day_clicked"
              data-track-placement="ce-soir"
            >
              <span class="text-sm font-semibold uppercase md:text-base">{{ item.dayName }}</span>
              <span class="text-xs">{{ officialCity(item.location.city) }}</span>
              <span class="text-xs font-semibold">Dès {{ item.openingLabel }}</span>
            </NuxtLink>
          </li>
        </ul>
        <p
          v-if="closedDaysText"
          class="mt-3 text-center text-2xs sm:text-xs"
        >
          {{ closedDaysText }}
        </p>
      </div>
    </div>
  </section>
</template>
