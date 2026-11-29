<script setup lang="ts">
import { WEEKDAY_SLUGS } from '~~/shared/domain/constants'

const { data } = useSite()
const contact = useContact()

/** Ce soir s'il reste du service, sinon le prochain jour ouvert */
const nextOpening = computed(() => data.value?.nextOpening ?? null)

/** Semaine type (saison active, indépendante des vacances et exceptions) */
const regularOpenDays = computed(() => data.value?.typicalWeek.days ?? [])

const closedDaysText = computed(() => {
  const closed = (data.value?.typicalWeek.closedWeekdays ?? []).map(w => `le ${WEEKDAY_SLUGS[w]}`)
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
        v-if="nextOpening"
        class="w-full"
      >
        <p class="text-sm font-semibold uppercase text-prod-accent">
          {{ nextOpening.label }}
        </p>
        <p class="font-cinzel text-xl font-bold uppercase md:text-2xl">
          <NuxtLink
            :to="`/${nextOpening.citySlug}`"
            class="underline-offset-4 hover:underline"
          >
            {{ nextOpening.city }}
          </NuxtLink>
        </p>
        <ul class="mt-4 border-y border-neutral-800 py-3 text-center text-base uppercase md:text-lg">
          <li v-if="nextOpening.location.name">
            {{ nextOpening.location.name }}
          </li>
          <li>{{ nextOpening.location.address }}</li>
          <li>{{ nextOpening.location.zip }} {{ nextOpening.city }}</li>
          <li class="font-semibold text-prod-accent">
            Dès {{ nextOpening.openingLabel }}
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
          v-if="nextOpening"
          :href="directionsUrl(nextOpening.location)"
          variant="secondary"
          icon="i-lucide-navigation"
          track="home_directions_clicked"
          placement="ce-soir"
          :city="nextOpening.city"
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
              :to="`/${item.citySlug}`"
              class="flex h-full w-36 select-none flex-col items-center justify-center rounded-lg border border-prod-base-100 px-3 py-2 transition-colors hover:bg-prod-base-200 hover:text-prod-primary"
              :class="nextOpening?.weekday === item.weekday ? 'bg-prod-base-100 text-prod-primary' : ''"
              data-track="home_planning_day_clicked"
              data-track-placement="ce-soir"
            >
              <span class="text-sm font-semibold uppercase md:text-base">{{ item.dayName }}</span>
              <span class="text-xs">{{ item.city }}</span>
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
