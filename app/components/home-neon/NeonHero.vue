<script setup lang="ts">
import type { Site, SiteDay } from '~/composables/useSite'
import { directionsUrl } from '~/utils/format'

const props = defineProps<{
  tonight?: Site['tonight']
  week: SiteDay[]
  phone: string
  phoneHref: string
}>()

const { t } = useI18n()
const localePath = useLocalePath()
const { hour, date, relativeDay } = useLocalized()

const weekDays = computed(() => props.week.slice(0, 7))
const todayDate = computed(() => props.tonight?.today.date ?? weekDays.value[0]?.date ?? '')

/** Jour sélectionné par défaut : ce soir s'il est encore ouvert, sinon la prochaine soirée ouverte de la semaine */
const defaultSelectedDate = computed(() => {
  const tonightState = props.tonight
  if (tonightState?.today.open && tonightState.status !== 'closed-now') {
    return tonightState.today.date
  }
  const nextOpen = weekDays.value.find(d => d.open && d.date !== todayDate.value)
    ?? weekDays.value.find(d => d.open)
  return nextOpen?.date ?? weekDays.value[0]?.date ?? ''
})

const selectedDate = ref('')

watch(defaultSelectedDate, (nextVal) => {
  if (!selectedDate.value || !weekDays.value.some(d => d.date === selectedDate.value)) {
    selectedDate.value = nextVal
  }
}, { immediate: true })

const selectedDay = computed(() =>
  weekDays.value.find(d => d.date === selectedDate.value) ?? weekDays.value[0] ?? null,
)

const nextOpenInWeek = computed(() =>
  weekDays.value.find(d => d.open && d.date > selectedDate.value)
  ?? weekDays.value.find(d => d.open)
  ?? null,
)

/** Pilule de statut live : jamais d'heure de fermeture */
const liveStatus = computed(() => {
  const tonight = props.tonight
  if (!tonight) return null
  const { today, status, next } = tonight

  if (today.open && today.location && status === 'open-now') {
    const timeLabel = hour(today.opensAt)
    return {
      tone: 'open' as const,
      label: timeLabel
        ? t('neon.hero.statusOpen', { city: today.location.city, time: timeLabel })
        : `${t('tonight.openNowLong')} · ${today.location.city}`,
    }
  }

  if (today.open && today.location && status === 'opens-later') {
    const timeLabel = hour(today.opensAt)
    return {
      tone: 'later' as const,
      label: timeLabel
        ? t('neon.hero.statusLater', { city: today.location.city, time: timeLabel })
        : `${today.location.city}`,
    }
  }

  if (next?.location) {
    return {
      tone: 'next' as const,
      label: t('neon.hero.statusNext', {
        day: relativeDay(next.date, today.date),
        city: next.location.city,
      }),
    }
  }

  return {
    tone: 'closed' as const,
    label: t('neon.hero.statusClosed'),
  }
})

function shortCity(city: string): string {
  return city.replace(/-lès-.*$/, '').replace(/-la-.*$/, '')
}

const tabEls = ref<(HTMLButtonElement | null)[]>([])

function selectDayByOffset(currentIndex: number, offset: number) {
  const len = weekDays.value.length
  if (!len) return
  const nextIndex = (currentIndex + offset + len) % len
  const nextDay = weekDays.value[nextIndex]
  if (!nextDay) return
  selectedDate.value = nextDay.date
  nextTick(() => {
    tabEls.value[nextIndex]?.focus()
  })
}

function jumpToNextOpen() {
  if (nextOpenInWeek.value) {
    selectedDate.value = nextOpenInWeek.value.date
  }
}
</script>

<template>
  <section class="relative overflow-hidden bg-neon-four text-neon-creme-dark">
    <!-- Visuel plein cadre chaleureux : Jérémy devant le feu de bois -->
    <div
      class="pointer-events-none absolute inset-0"
      aria-hidden="true"
    >
      <img
        src="/images/neon/Jeremy-devant-le-feu.jpg"
        alt=""
        width="1600"
        height="1332"
        fetchpriority="high"
        decoding="async"
        class="size-full object-cover object-[56%_22%] opacity-85 lg:ml-auto lg:w-[66%] lg:object-[50%_20%] lg:opacity-100"
      >
      <!-- Dégradés directionnels lisibles (mobile vertical, desktop horizontal) -->
      <div class="absolute inset-0 bg-[linear-gradient(180deg,rgb(20_17_15/.55)_0%,rgb(20_17_15/.78)_44%,rgb(20_17_15/.97)_76%,#14110F_100%)] lg:bg-[linear-gradient(90deg,#14110F_0%,#14110F_35%,rgb(20_17_15/.82)_54%,rgb(20_17_15/.24)_76%,rgb(20_17_15/.45)_100%),linear-gradient(0deg,#14110F_0%,rgb(20_17_15/.72)_22%,transparent_52%)]" />
      <!-- Halo braise discret -->
      <div class="absolute -bottom-24 right-8 size-72 rounded-full bg-neon-braise/20 blur-3xl lg:right-24 lg:size-96" />
    </div>

    <div class="relative mx-auto flex max-w-[1200px] flex-col justify-between gap-10 px-5 pb-8 pt-10 md:pb-12 md:pt-16 lg:px-10 lg:pt-20">
      <!-- Contenu principal du héros -->
      <div class="max-w-[610px]">
        <!-- Pilule statut live -->
        <div class="min-h-9">
          <ClientOnly>
            <NuxtLink
              v-if="liveStatus"
              :to="localePath('nous-trouver')"
              class="inline-flex max-w-full items-center gap-2.5 rounded-full border border-neon-creme-dark/15 bg-neon-four-soft/85 px-3.5 py-1.5 text-[13px] font-medium text-neon-creme-dark backdrop-blur-sm transition hover:border-neon-ambre/50"
            >
              <span
                class="relative flex size-2.5 shrink-0"
                aria-hidden="true"
              >
                <span
                  v-if="liveStatus.tone === 'open'"
                  class="absolute inline-flex size-full animate-ping rounded-full bg-neon-basilic opacity-75 motion-reduce:hidden"
                />
                <span
                  class="relative inline-flex size-2.5 rounded-full"
                  :class="{
                    'bg-neon-basilic': liveStatus.tone === 'open',
                    'bg-neon-ambre': liveStatus.tone === 'later',
                    'bg-neon-ambre/75': liveStatus.tone === 'next',
                    'bg-neon-brume': liveStatus.tone === 'closed',
                  }"
                />
              </span>
              <span class="truncate">{{ liveStatus.label }}</span>
            </NuxtLink>
            <template #fallback>
              <span class="inline-flex items-center gap-2 rounded-full border border-neon-creme-dark/15 bg-neon-four-soft/80 px-3.5 py-1.5 text-[13px] font-medium text-neon-brume">
                <span class="size-2 rounded-full bg-neon-ambre" />
                {{ t('neon.hero.kicker') }}
              </span>
            </template>
          </ClientOnly>
        </div>

        <p class="neon-kicker mt-5 text-neon-ambre">
          {{ t('neon.hero.kicker') }}
        </p>

        <!-- Unique H1 de la page -->
        <h1 class="neon-heading mt-3 text-[clamp(2.55rem,8.8vw,4.85rem)] font-semibold leading-[0.98] tracking-[-0.025em] text-neon-creme-dark">
          {{ t('neon.hero.titleStart') }}
          <span class="block italic text-neon-ambre">{{ t('neon.hero.titleHighlight') }}</span>
          <span class="block text-[0.76em] font-medium text-neon-creme-dark/90">{{ t('neon.hero.titleEnd') }}</span>
        </h1>

        <p class="mt-4 max-w-[46ch] text-[15.5px] leading-relaxed text-neon-brume md:mt-5 md:text-[17px]">
          {{ t('neon.hero.lead') }}
        </p>

        <!-- Double CTA -->
        <div class="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <a
            :href="phoneHref"
            class="neon-btn-braise w-full sm:w-auto"
            data-track="call_clicked"
            data-track-placement="hero"
          >
            <UIcon
              name="i-lucide-phone-call"
              class="size-[18px] shrink-0"
            />
            <span class="tabular-nums">{{ t('neon.hero.callCta', { phone }) }}</span>
          </a>
          <NuxtLink
            :to="localePath('la-carte')"
            class="neon-btn-outline-dark w-full sm:w-auto"
          >
            <span>{{ t('neon.hero.menuCta') }}</span>
            <UIcon
              name="i-lucide-arrow-right"
              class="size-4 shrink-0"
            />
          </NuxtLink>
        </div>
      </div>

      <!-- Dock interactif de la semaine -->
      <div
        v-if="weekDays.length"
        class="rounded-2xl border border-neon-four-line bg-neon-four-soft/90 p-3.5 shadow-[0_24px_60px_-28px_rgb(0_0_0/.85)] backdrop-blur-md md:p-5"
      >
        <div class="mb-3 flex items-center justify-between gap-3">
          <p class="neon-kicker flex items-center gap-2 text-neon-brume">
            <UIcon
              name="i-lucide-flame"
              class="size-3.5 text-neon-ambre"
            />
            <span>{{ t('neon.hero.dockTitle') }}</span>
          </p>
          <NuxtLink
            :to="localePath('nous-trouver')"
            class="inline-flex items-center gap-1 text-xs font-semibold text-neon-ambre transition hover:text-neon-creme-dark"
          >
            <span>{{ t('neon.hero.dockSeeAll') }}</span>
            <UIcon
              name="i-lucide-chevron-right"
              class="size-3.5"
            />
          </NuxtLink>
        </div>

        <!-- Onglets jours (7 jours sur une ligne sans débordement horizontal) -->
        <div
          role="tablist"
          :aria-label="t('neon.hero.dockTitle')"
          class="grid grid-cols-7 gap-1 sm:gap-1.5"
        >
          <button
            v-for="(day, index) in weekDays"
            :id="`neon-hero-day-tab-${day.date}`"
            :key="day.date"
            :ref="(el) => { tabEls[index] = el as HTMLButtonElement | null }"
            type="button"
            role="tab"
            :aria-selected="selectedDay?.date === day.date"
            :aria-controls="`neon-hero-day-panel-${day.date}`"
            :tabindex="selectedDay?.date === day.date ? 0 : -1"
            class="group flex min-w-0 flex-col items-center justify-center rounded-xl border px-1 py-2 text-center transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neon-ambre sm:px-2 sm:py-2.5"
            :class="[
              selectedDay?.date === day.date
                ? 'border-neon-ambre/70 bg-neon-four text-neon-creme-dark shadow-sm'
                : day.open
                  ? 'border-transparent bg-neon-creme-dark/[0.04] text-neon-creme-dark/85 hover:border-neon-four-line hover:bg-neon-creme-dark/[0.08]'
                  : 'border-transparent bg-transparent text-neon-brume/85 hover:bg-neon-creme-dark/[0.04]',
            ]"
            @click="selectedDate = day.date"
            @keydown.left.prevent="selectDayByOffset(index, -1)"
            @keydown.right.prevent="selectDayByOffset(index, 1)"
          >
            <span
              class="text-[11px] font-semibold uppercase tracking-wider"
              :class="day.date === todayDate ? 'text-neon-ambre' : 'text-neon-brume'"
            >
              {{ date(day.date, { weekday: 'short' }) }}
            </span>
            <span class="mt-0.5 text-sm font-bold tabular-nums sm:text-base">
              {{ date(day.date, { day: 'numeric' }) }}
            </span>
            <span
              v-if="day.open && day.location"
              class="mt-1 hidden w-full truncate text-[11px] font-medium text-neon-brume sm:block"
              :class="selectedDay?.date === day.date && 'text-neon-creme-dark/90'"
            >
              {{ shortCity(day.location.city) }}
            </span>
            <span
              class="mt-1 size-1.5 rounded-full sm:mt-1.5"
              :class="day.open ? (day.date === todayDate ? 'bg-neon-basilic' : 'bg-neon-ambre') : 'bg-neon-four-line'"
              aria-hidden="true"
            />
          </button>
        </div>

        <!-- Détail du jour sélectionné -->
        <div
          v-if="selectedDay"
          :id="`neon-hero-day-panel-${selectedDay.date}`"
          role="tabpanel"
          :aria-labelledby="`neon-hero-day-tab-${selectedDay.date}`"
          class="mt-3.5 rounded-xl border border-neon-four-line/80 bg-neon-four/90 px-4 py-3.5 md:px-5 md:py-4"
        >
          <div
            v-if="selectedDay.open && selectedDay.location"
            class="flex flex-col gap-3.5 sm:flex-row sm:items-center sm:justify-between"
          >
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-2">
                <span class="neon-heading text-xl font-semibold text-neon-creme-dark md:text-2xl">
                  {{ selectedDay.location.city }}
                </span>
                <span
                  v-if="selectedDay.date === todayDate"
                  class="rounded-full bg-neon-ambre/20 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-neon-ambre"
                >
                  {{ t('neon.hero.tonightBadge') }}
                </span>
                <span
                  v-if="selectedDay.opensAt"
                  class="inline-flex items-center gap-1 text-sm font-semibold text-neon-creme-dark/90 tabular-nums"
                >
                  <UIcon
                    name="i-lucide-clock"
                    class="size-3.5 text-neon-ambre"
                  />
                  {{ t('neon.hero.fromTime', { time: hour(selectedDay.opensAt) }) }}
                </span>
              </div>
              <p class="mt-1 text-sm text-neon-brume">
                <span class="font-medium text-neon-creme-dark/90">{{ selectedDay.location.name }}</span>
                <span aria-hidden="true"> · </span>
                <span>{{ selectedDay.location.address }}, {{ selectedDay.location.zip }} {{ selectedDay.location.city }}</span>
              </p>
            </div>

            <a
              :href="directionsUrl(selectedDay.location)"
              target="_blank"
              rel="noopener noreferrer"
              class="inline-flex shrink-0 items-center justify-center gap-2 rounded-full border border-neon-ambre/45 bg-neon-ambre/12 px-4 py-2.5 text-sm font-semibold text-neon-creme-dark transition hover:border-neon-ambre hover:bg-neon-ambre/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neon-ambre"
              data-track="maps_clicked"
              data-track-placement="hero-dock"
              :data-track-city="selectedDay.location.city"
            >
              <UIcon
                name="i-lucide-navigation"
                class="size-4 text-neon-ambre"
              />
              <span>{{ t('neon.hero.directions') }}</span>
            </a>
          </div>

          <!-- Jour de repos -->
          <div
            v-else
            class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <div>
              <p class="neon-heading text-lg font-medium text-neon-creme-dark/90">
                {{ t('neon.hero.restTitle') }}
              </p>
              <p class="mt-0.5 text-sm text-neon-brume">
                {{ t('neon.hero.restHint') }}
              </p>
            </div>
            <button
              v-if="nextOpenInWeek"
              type="button"
              class="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full border border-neon-four-line bg-neon-four-soft px-4 py-2 text-sm font-semibold text-neon-ambre transition hover:border-neon-ambre/60"
              @click="jumpToNextOpen"
            >
              <span>{{ t('neon.hero.jumpNext') }}</span>
              <UIcon
                name="i-lucide-arrow-right"
                class="size-4"
              />
            </button>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
