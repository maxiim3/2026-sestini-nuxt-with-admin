<script setup lang="ts">
const { data } = useSite()
const { t } = useI18n()
const { tag } = useLocalized()
const { contact } = useSiteSettings()
const { closure, nextOpening, regularDays } = useSchedule()

const closedDaysText = computed(() => {
  const days = (data.value?.typicalWeek.closedWeekdays ?? []).map(w => t(`days.regular.${w}`))
  return days.length ? t('tonight.closedOn', { days: new Intl.ListFormat(tag.value).format(days) }) : ''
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
        {{ t('home.whereTitle') }}
      </SiteProdSectionTitle>

      <p class="mx-4 text-center text-base md:text-lg">
        {{ t('home.takeaway') }}
      </p>

      <div
        v-if="closure"
        class="[--focus-ring:var(--color-coconut-300)] w-full max-w-2xl border-y border-[#f9efd9]/15 border-l-2 border-l-[#e0aa3e] bg-[#141718] px-5 py-6 text-center text-prod-primary"
      >
        <p class="text-xs font-semibold uppercase tracking-[0.12em] text-[#e0aa3e]">
          {{ t('tonight.closure') }}
        </p>
        <p class="mt-2 font-cinzel text-xl font-bold uppercase text-coconut-200 md:text-2xl">
          {{ closure.title }}
        </p>
        <p
          v-if="closure.note"
          class="mt-2 text-sm text-prod-primary/85 md:text-base"
        >
          {{ closure.note }}
        </p>
        <div
          v-if="nextOpening"
          class="mt-5 border-t border-[#f9efd9]/15 pt-4"
        >
          <p class="text-xs font-semibold uppercase tracking-wide text-[#e0aa3e]">
            {{ t('tonight.reopening') }}
          </p>
          <p class="mt-1 font-cinzel text-lg font-bold uppercase text-prod-primary md:text-xl">
            {{ nextOpening.label }} ·
            <NuxtLink
              :to="`/${nextOpening.citySlug}`"
              class="underline-offset-4 hover:underline"
            >
              {{ nextOpening.city }}
            </NuxtLink>
          </p>
          <p class="mt-1 text-sm text-prod-primary/85 md:text-base">
            <template v-if="nextOpening.location.name">
              {{ nextOpening.location.name }} ·
            </template>
            {{ nextOpening.location.address }} · {{ t('tonight.fromStart', { time: nextOpening.openingLabel }) }}
          </p>
        </div>
      </div>

      <div
        v-else-if="nextOpening"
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
            {{ t('tonight.fromStart', { time: nextOpening.openingLabel }) }}
          </li>
        </ul>
      </div>

      <div
        v-if="!closure"
        class="flex w-full flex-col items-center justify-center gap-3 md:w-auto md:flex-row"
      >
        <SiteProdActionButton
          :href="contact.phoneHref"
          variant="primary"
          icon="i-lucide-phone"
          track="call_clicked"
          placement="ce-soir"
        >
          {{ t('nav.call') }}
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
          {{ t('tonight.itinerary') }}
          <br>
          Google Maps
        </SiteProdActionButton>
      </div>

      <div class="w-full">
        <p class="text-center text-2xs sm:text-xs">
          {{ t('home.weekLocations') }}
        </p>
        <ul class="mt-4 flex flex-wrap items-stretch justify-center gap-3">
          <li
            v-for="item in regularDays"
            :key="item.weekday"
          >
            <NuxtLink
              :to="`/${item.citySlug}`"
              class="flex h-full w-36 select-none flex-col items-center justify-center rounded-lg border border-prod-base-100 px-3 py-2 transition-colors hover:bg-prod-base-200 hover:text-prod-primary"
              :class="!closure && nextOpening?.weekday === item.weekday ? 'bg-prod-base-100 text-prod-primary' : ''"
              data-track="home_planning_day_clicked"
              data-track-placement="ce-soir"
            >
              <span class="text-sm font-semibold uppercase md:text-base">{{ item.dayName }}</span>
              <span class="text-xs">{{ item.city }}</span>
              <span class="text-xs font-semibold">{{ t('tonight.fromStart', { time: item.openingLabel }) }}</span>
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
