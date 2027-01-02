<script setup lang="ts">
import {
  PRIZE_LABELS,
  type ContestPhase,
  type ContestVillage,
  type PrizePlan,
} from '~~/shared/domain/contest'
import { formatParisDate, parseParisTimestamp } from '~~/shared/domain/dates'

definePageMeta({ i18n: false })

interface PublicContestResponse {
  slug: string
  title: string
  tagline: string
  startsAt: string
  endsAt: string
  prizeValidUntil: string
  status: string
  phase: ContestPhase
  allWin: boolean
  prizePlan: PrizePlan
  drawnAt: string | null
  villages: { slug: ContestVillage, label: string, location: string }[]
}

const route = useRoute()
const slug = computed(() => String(route.params.slug ?? ''))
const source = computed(() => {
  const q = route.query.source
  return typeof q === 'string' && q.trim() ? q.trim() : 'site'
})

const { data: contest, error, refresh } = await useFetch<PublicContestResponse>(() => `/api/public/contests/${encodeURIComponent(slug.value)}`, {
  key: () => `public-contest-${slug.value}`,
})

useSeoMeta({
  title: () => contest.value ? `${contest.value.title} · Sestini Pizza` : 'Jeu concours · Sestini Pizza',
  description: () => contest.value
    ? `${contest.value.title} — ${contest.value.tagline} Gratuit, sans obligation d’achat.`
    : 'Jeu gratuit sans obligation d’achat Sestini Pizza.',
  robots: 'noindex',
})

// ---------------------------------------------------------------------------
// Scène 3D
// ---------------------------------------------------------------------------

const stageEl = ref<HTMLElement | null>(null)
const sceneReady = ref(false)
const burstTrigger = ref(0)

// ---------------------------------------------------------------------------
// Compte à rebours (rendu client uniquement, dans <ClientOnly>)
// ---------------------------------------------------------------------------

const now = ref(0)
let tick: ReturnType<typeof setInterval> | undefined
let refreshedAtZero = false

const countdownTarget = computed<{ at: number, label: string } | null>(() => {
  const c = contest.value
  if (!c) return null
  if (c.phase === 'upcoming') return { at: parseParisTimestamp(c.startsAt), label: 'Ouverture des participations dans' }
  if (c.phase === 'open') return { at: parseParisTimestamp(c.endsAt), label: 'Fin des participations dans' }
  return null
})

const countdown = computed(() => {
  const target = countdownTarget.value
  if (!target || !now.value) return null
  const ms = Math.max(0, target.at - now.value)
  const s = Math.floor(ms / 1000)
  return {
    done: ms === 0,
    units: [
      { label: 'Jours', value: Math.floor(s / 86400) },
      { label: 'Heures', value: Math.floor((s % 86400) / 3600) },
      { label: 'Minutes', value: Math.floor((s % 3600) / 60) },
      { label: 'Secondes', value: s % 60 },
    ],
  }
})

const COUNTDOWN_PLACEHOLDER = ['Jours', 'Heures', 'Minutes', 'Secondes']

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

watch(() => countdown.value?.done, (done) => {
  // Bascule de phase (ouverture ou clôture) : on recharge l'état du jeu une fois
  if (done && !refreshedAtZero) {
    refreshedAtZero = true
    setTimeout(() => {
      void refresh()
    }, 1500)
  }
})

onMounted(() => {
  now.value = Date.now()
  tick = setInterval(() => {
    now.value = Date.now()
  }, 1000)
})

onBeforeUnmount(() => {
  if (tick) clearInterval(tick)
})

// ---------------------------------------------------------------------------
// Lots
// ---------------------------------------------------------------------------

const prizes = computed(() => {
  const c = contest.value
  if (!c) return []
  const list = [
    {
      key: 'pizza1',
      icon: 'i-lucide-pizza',
      count: `${c.prizePlan.pizza1} ×`,
      label: PRIZE_LABELS.pizza1,
      note: 'par village',
      badge: null as string | null,
      grand: false,
      order: 'order-2 md:order-1',
    },
    {
      key: 'pizzas3',
      icon: 'i-lucide-crown',
      count: `${c.prizePlan.pizzas3} ×`,
      label: PRIZE_LABELS.pizzas3,
      note: 'par village',
      badge: 'Grand lot',
      grand: true,
      order: 'order-1 md:order-2',
    },
  ]
  if (c.allWin) {
    list.push({
      key: 'stamp1',
      icon: 'i-lucide-stamp',
      count: 'Tous',
      label: PRIZE_LABELS.stamp1,
      note: 'pour tous les autres participants confirmés',
      badge: '100 % gagnant',
      grand: false,
      order: 'order-3',
    })
  }
  return list
})

// ---------------------------------------------------------------------------
// Rappel calendrier (.ics) et partage
// ---------------------------------------------------------------------------

function icsDate(ms: number): string {
  return new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
}

function icsEscape(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/[,;]/g, m => `\\${m}`).replace(/\n/g, '\\n')
}

function downloadReminder() {
  const c = contest.value
  if (!c) return
  const start = parseParisTimestamp(c.startsAt)
  const url = `${window.location.origin}/jeu/${c.slug}`
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Sestini Pizza//Grand Jeu de Noel//FR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${c.slug}-${start}@sestini-pizza.fr`,
    `DTSTAMP:${icsDate(Date.now())}`,
    `DTSTART:${icsDate(start)}`,
    `DTEND:${icsDate(start + 30 * 60 * 1000)}`,
    `SUMMARY:${icsEscape(`${c.title} · Sestini Pizza`)}`,
    `DESCRIPTION:${icsEscape(`Ouverture du jeu gratuit, sans obligation d’achat. Participer : ${url}`)}`,
    `URL:${url}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${icsEscape(c.title)}`,
    'TRIGGER:PT0M',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ]
  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' })
  const href = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = href
  a.download = `${c.slug}-rappel.ics`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(href), 1000)
}

const shareFeedback = ref('')
let shareTimer: ReturnType<typeof setTimeout> | undefined

async function share() {
  const c = contest.value
  if (!c) return
  const url = `${window.location.origin}/jeu/${c.slug}`
  const payload = { url, title: `${c.title} · Sestini Pizza`, text: `${c.tagline} Gratuit, sans obligation d’achat.` }
  try {
    if (typeof navigator.share === 'function') {
      await navigator.share(payload)
      return
    }
    await navigator.clipboard.writeText(url)
    shareFeedback.value = 'Lien copié !'
  }
  catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return
    shareFeedback.value = 'Copie impossible, partagez l’adresse de la page.'
  }
  if (shareTimer) clearTimeout(shareTimer)
  shareTimer = setTimeout(() => {
    shareFeedback.value = ''
  }, 2500)
}

// ---------------------------------------------------------------------------
// Formulaire
// ---------------------------------------------------------------------------

const village = ref<ContestVillage | ''>('')
const email = ref('')
const firstName = ref('')
const newsletterOptIn = ref(false)
const website = ref('')

const submitting = ref(false)
const submitError = ref('')
const submitSuccess = ref<{ status: 'pending_confirmation' | 'already_confirmed', message: string } | null>(null)

async function submit() {
  if (!contest.value || submitting.value) return
  submitError.value = ''

  if (!village.value) {
    submitError.value = 'Veuillez choisir votre village habituel.'
    return
  }

  submitting.value = true
  try {
    const res = await $fetch<{ ok: true, status: 'pending_confirmation' | 'already_confirmed', message: string }>(
      `/api/public/contests/${encodeURIComponent(contest.value.slug)}/participate`,
      {
        method: 'POST',
        body: {
          village: village.value,
          email: email.value.trim(),
          firstName: firstName.value.trim() || undefined,
          newsletterOptIn: newsletterOptIn.value,
          source: source.value,
          website: website.value,
        },
      },
    )
    submitSuccess.value = { status: res.status, message: res.message }
    burstTrigger.value++
  }
  catch (err) {
    const e = err as { data?: { statusMessage?: string, message?: string }, statusMessage?: string }
    submitError.value = e.data?.statusMessage ?? e.statusMessage ?? 'Impossible d’enregistrer votre participation pour le moment.'
  }
  finally {
    submitting.value = false
  }
}

const steps = [
  { icon: 'i-lucide-map-pin', title: 'Choisis ton village', text: 'Pignan, Vic-la-Gardiole ou Villeneuve-lès-Maguelone.' },
  { icon: 'i-lucide-mail-check', title: 'Confirme ton e-mail', text: 'Un clic sur le lien reçu valide ta participation.' },
  { icon: 'i-lucide-gift', title: '100 % gagnant au tirage', text: 'Chaque participant confirmé repart avec un lot.' },
]
</script>

<template>
  <div class="relative overflow-x-clip bg-[#07120d] text-prod-primary">
    <!-- Introuvable -->
    <div
      v-if="error || !contest"
      class="px-4 pb-16 pt-28 md:pt-36"
    >
      <div class="mx-auto max-w-2xl rounded-2xl border border-[#e5b964]/25 bg-white/5 p-8 text-center backdrop-blur">
        <UIcon
          name="i-lucide-calendar-x"
          class="mx-auto size-10 text-coconut-200"
        />
        <h1 class="mt-4 font-cinzel text-2xl font-semibold text-prod-primary">
          Jeu introuvable
        </h1>
        <p class="mt-2 text-sm text-woodsmoke-200">
          Ce jeu n’existe pas ou n’est plus accessible.
        </p>
        <NuxtLink
          to="/"
          class="btn-fire mt-6 min-h-[44px] text-sm"
        >
          Retour à l’accueil
        </NuxtLink>
      </div>
    </div>

    <template v-else>
      <!-- ================================================================ -->
      <!-- HERO cinématique                                                  -->
      <!-- ================================================================ -->
      <section
        class="relative isolate overflow-hidden px-4 pb-14 pt-28 md:pb-20 md:pt-36"
        aria-labelledby="contest-title"
      >
        <!-- Fond immersif : halo sapin nuit + braise -->
        <div
          class="pointer-events-none absolute inset-0 -z-20 bg-[radial-gradient(ellipse_at_70%_45%,#0c2118_0%,#07120d_55%,#050b08_100%)]"
          aria-hidden="true"
        />
        <div class="absolute inset-0 -z-10">
          <ClientOnly>
            <ContestChristmasScene3D
              :stage="stageEl"
              :burst-trigger="burstTrigger"
              @ready="sceneReady = true"
            />
            <template #fallback>
              <div
                class="absolute inset-0 bg-[radial-gradient(circle_at_72%_50%,rgba(245,158,11,0.22),transparent_45%)] max-lg:bg-[radial-gradient(circle_at_50%_22%,rgba(245,158,11,0.22),transparent_45%)]"
                aria-hidden="true"
              />
            </template>
          </ClientOnly>
        </div>

        <div class="pointer-events-none relative mx-auto grid max-w-6xl items-center gap-6 lg:grid-cols-[1.05fr_0.95fr] lg:gap-10">
          <!-- Zone du coffret 3D (au-dessus du texte sur mobile, à droite sur desktop) -->
          <div
            ref="stageEl"
            class="relative mx-auto flex h-[280px] w-full max-w-[420px] items-center justify-center sm:h-[320px] lg:order-2 lg:h-[460px] lg:max-w-none"
          >
            <div
              v-if="!sceneReady"
              class="flex size-36 items-center justify-center rounded-3xl border-2 border-[#e5b964] bg-[#161418] shadow-[0_0_80px_rgba(245,158,11,0.45)]"
              aria-hidden="true"
            >
              <UIcon
                name="i-lucide-gift"
                class="size-16 text-[#f4b942]"
              />
            </div>
            <p
              v-else
              class="absolute bottom-0 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-black/35 px-3 py-1 text-2xs font-medium tracking-wide text-coconut-100/80 backdrop-blur-sm motion-reduce:hidden"
            >
              Fais-le tourner · touche-le ✨
            </p>
          </div>

          <!-- Texte -->
          <div class="text-center lg:order-1 lg:text-left">
            <p class="inline-block max-w-full text-balance rounded-full border border-[#f4b942]/60 bg-[#f4b942]/10 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#f9dc9a] shadow-[0_0_24px_rgba(244,185,66,0.35)] backdrop-blur-sm sm:text-xs">
              <span class="whitespace-nowrap"><UIcon
                name="i-lucide-sparkles"
                class="mr-1.5 inline-block size-3.5 shrink-0 align-[-0.15em]"
              />Gratuit</span> · Sans obligation d’achat<template v-if="contest.allWin">
                · <span class="whitespace-nowrap">100&nbsp;% gagnant</span>
              </template>
            </p>

            <h1
              id="contest-title"
              class="mt-5 bg-linear-to-b from-[#fff4d6] via-[#f4b942] to-[#c26a12] bg-clip-text font-cinzel-deco text-4xl font-bold leading-[1.08] text-transparent drop-shadow-[0_2px_18px_rgba(244,185,66,0.25)] sm:text-5xl lg:text-6xl"
            >
              {{ contest.title }}
            </h1>

            <p class="mt-4 text-lg font-medium text-coconut-100 sm:text-xl">
              {{ contest.tagline }}
            </p>

            <p class="mt-3 inline-flex items-start justify-center gap-2 text-left text-sm text-woodsmoke-200 lg:justify-start">
              <UIcon
                name="i-lucide-calendar-days"
                class="mt-0.5 size-4 shrink-0 text-[#e5b964]"
              />
              <span>Du <strong class="text-coconut-50">{{ formatParisDate(contest.startsAt) }}</strong> au <strong class="text-coconut-50">{{ formatParisDate(contest.endsAt) }}</strong> <span class="whitespace-nowrap text-woodsmoke-300">(heure de Paris)</span></span>
            </p>

            <!-- Compte à rebours -->
            <div
              v-if="contest.phase === 'upcoming' || contest.phase === 'open'"
              class="mt-7"
            >
              <ClientOnly>
                <div>
                  <p class="text-xs font-semibold uppercase tracking-[0.2em] text-[#e5b964]">
                    {{ countdownTarget?.label }}
                  </p>
                  <div
                    class="mt-3 grid max-w-md grid-cols-4 gap-2 max-lg:mx-auto sm:gap-3"
                    role="timer"
                    aria-live="off"
                  >
                    <div
                      v-for="u in countdown?.units ?? []"
                      :key="u.label"
                      class="rounded-2xl border border-[#e5b964]/40 bg-white/[0.06] px-1 py-3 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_10px_30px_-12px_rgba(244,185,66,0.45)] backdrop-blur-md"
                    >
                      <span class="block font-cinzel text-2xl font-bold tabular-nums text-[#f9dc9a] sm:text-4xl">{{ pad2(u.value) }}</span>
                      <span class="mt-1 block text-2xs font-semibold uppercase tracking-wider text-coconut-200/90">{{ u.label }}</span>
                    </div>
                  </div>
                </div>
                <template #fallback>
                  <p class="text-xs font-semibold uppercase tracking-[0.2em] text-[#e5b964]">
                    {{ contest.phase === 'upcoming' ? 'Ouverture des participations dans' : 'Fin des participations dans' }}
                  </p>
                  <div class="mt-3 grid max-w-md grid-cols-4 gap-2 max-lg:mx-auto sm:gap-3">
                    <div
                      v-for="label in COUNTDOWN_PLACEHOLDER"
                      :key="label"
                      class="rounded-2xl border border-[#e5b964]/40 bg-white/[0.06] px-1 py-3 text-center backdrop-blur-md"
                    >
                      <span class="block font-cinzel text-2xl font-bold tabular-nums text-[#f9dc9a] sm:text-4xl">--</span>
                      <span class="mt-1 block text-2xs font-semibold uppercase tracking-wider text-coconut-200/90">{{ label }}</span>
                    </div>
                  </div>
                </template>
              </ClientOnly>
            </div>

            <div class="mt-8 flex flex-wrap items-center justify-center gap-3 lg:justify-start">
              <a
                href="#participer"
                class="btn-fire pointer-events-auto min-h-[48px] px-7 text-sm uppercase tracking-wide"
              >
                <UIcon
                  name="i-lucide-ticket"
                  class="size-4 shrink-0"
                />
                {{ contest.phase === 'open' ? 'Je participe' : 'Comment participer' }}
              </a>
              <a
                href="#lots"
                class="pointer-events-auto inline-flex min-h-[48px] items-center gap-2 rounded-full border border-[#e5b964]/50 px-6 text-sm font-semibold text-coconut-100 transition hover:border-[#f4b942] hover:bg-white/5"
              >
                Voir les lots
              </a>
            </div>
          </div>
        </div>
      </section>

      <div class="relative px-4 pb-20">
        <div class="mx-auto max-w-5xl space-y-16">
          <!-- ============================================================ -->
          <!-- PODIUM DES LOTS                                               -->
          <!-- ============================================================ -->
          <section
            id="lots"
            aria-labelledby="lots-title"
            class="scroll-mt-28"
          >
            <div class="text-center">
              <p class="text-xs font-semibold uppercase tracking-[0.22em] text-[#e5b964]">
                Dans chacun des 3 villages
              </p>
              <h2
                id="lots-title"
                class="mt-2 font-cinzel-deco text-3xl font-bold text-coconut-50 sm:text-4xl"
              >
                Les lots à gagner
              </h2>
            </div>

            <ul class="mt-10 grid gap-5 md:grid-cols-3 md:items-end">
              <li
                v-for="p in prizes"
                :key="p.key"
                class="relative flex flex-col items-center rounded-3xl border p-6 text-center backdrop-blur-sm transition"
                :class="[
                  p.order,
                  p.grand
                    ? 'border-[#f4b942] bg-linear-to-b from-[#2a1d0b] to-[#120d06] pb-10 pt-10 shadow-[0_0_0_1px_rgba(244,185,66,0.4),0_25px_70px_-20px_rgba(244,185,66,0.55)] md:-translate-y-6'
                    : 'border-[#e5b964]/30 bg-white/[0.04]',
                ]"
              >
                <span
                  v-if="p.badge"
                  class="absolute -top-3.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-3.5 py-1 text-2xs font-bold uppercase tracking-[0.16em] shadow-lg"
                  :class="p.grand
                    ? 'bg-linear-to-b from-[#fbe2a0] to-[#e0aa3e] text-[#1a1206]'
                    : 'bg-emerald-600 text-white'"
                >
                  {{ p.badge }}
                </span>
                <span
                  class="flex items-center justify-center rounded-full"
                  :class="p.grand
                    ? 'size-20 bg-[#f4b942]/15 ring-2 ring-[#f4b942]/60'
                    : 'size-14 bg-white/5 ring-1 ring-[#e5b964]/40'"
                >
                  <UIcon
                    :name="p.icon"
                    :class="p.grand ? 'size-10 text-[#f4b942]' : 'size-7 text-[#e5b964]'"
                  />
                </span>
                <p
                  class="mt-4 font-cinzel font-bold text-[#f9dc9a]"
                  :class="p.grand ? 'text-3xl' : 'text-2xl'"
                >
                  {{ p.count }}
                </p>
                <p
                  class="mt-1 font-semibold text-coconut-50"
                  :class="p.grand ? 'text-lg' : 'text-base'"
                >
                  {{ p.label }}
                </p>
                <p class="mt-1 text-sm text-woodsmoke-200">
                  {{ p.note }}
                </p>
              </li>
            </ul>

            <div class="mt-8 flex flex-wrap items-center justify-center gap-2.5">
              <span class="text-xs font-medium text-woodsmoke-200">Tirages indépendants :</span>
              <span
                v-for="v in contest.villages"
                :key="v.slug"
                class="inline-flex items-center gap-1.5 rounded-full border border-[#e5b964]/35 bg-[#0c2118] px-3.5 py-1.5 text-xs font-semibold text-coconut-100"
              >
                <UIcon
                  name="i-lucide-map-pin"
                  class="size-3.5 text-[#e5b964] shrink-0"
                />
                {{ v.label }}
              </span>
            </div>
            <p class="mt-4 text-center text-xs text-woodsmoke-300">
              Une seule participation par personne, tous emplacements confondus · Retrait des lots au camion jusqu’au {{ formatParisDate(contest.prizeValidUntil) }}.
            </p>
          </section>

          <!-- ============================================================ -->
          <!-- PARTICIPATION                                                 -->
          <!-- ============================================================ -->
          <div
            id="participer"
            class="mx-auto max-w-2xl scroll-mt-28"
          >
            <!-- Phase à venir -->
            <section
              v-if="contest.phase === 'upcoming'"
              aria-labelledby="upcoming-title"
              class="rounded-3xl border border-[#e5b964]/40 bg-linear-to-b from-[#0f281d] to-[#0a1712] p-6 shadow-[0_30px_80px_-30px_rgba(244,185,66,0.35)] sm:p-9"
            >
              <div class="text-center">
                <UIcon
                  name="i-lucide-bell-ring"
                  class="mx-auto size-9 text-[#f4b942]"
                />
                <h2
                  id="upcoming-title"
                  class="mt-3 font-cinzel-deco text-2xl font-bold text-coconut-50 sm:text-3xl"
                >
                  Ouverture le {{ formatParisDate(contest.startsAt) }}
                </h2>
                <p class="mt-2 text-sm text-woodsmoke-200">
                  Note la date : les participations ouvrent ce jour-là (heure de Paris).
                </p>
              </div>

              <h3 class="mt-8 text-center text-xs font-semibold uppercase tracking-[0.2em] text-[#e5b964]">
                Comment ça marche en 3 étapes
              </h3>
              <ol class="mt-4 grid gap-3 sm:grid-cols-3">
                <li
                  v-for="(s, i) in steps"
                  :key="s.title"
                  class="relative rounded-2xl border border-[#e5b964]/25 bg-white/[0.04] p-4 text-center"
                >
                  <span class="mx-auto flex size-9 items-center justify-center rounded-full bg-linear-to-b from-[#fbe2a0] to-[#e0aa3e] font-cinzel text-sm font-bold text-[#1a1206]">
                    {{ i + 1 }}
                  </span>
                  <p class="mt-3 inline-flex items-start justify-center gap-1.5 text-left text-sm font-semibold text-coconut-50">
                    <UIcon
                      :name="s.icon"
                      class="mt-0.5 size-4 shrink-0 text-[#e5b964]"
                    />
                    <span>{{ s.title }}</span>
                  </p>
                  <p class="mt-1 text-xs leading-relaxed text-woodsmoke-200">
                    {{ s.text }}
                  </p>
                </li>
              </ol>

              <div class="mt-8 flex flex-col items-stretch gap-3 sm:flex-row sm:justify-center">
                <button
                  type="button"
                  class="btn-fire min-h-[48px] px-5 py-2.5 text-sm leading-snug"
                  @click="downloadReminder"
                >
                  <UIcon
                    name="i-lucide-calendar-plus"
                    class="size-4 shrink-0"
                  />
                  <span class="min-w-0 text-left">Ajouter un rappel ({{ formatParisDate(contest.startsAt) }})</span>
                </button>
                <button
                  type="button"
                  class="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full border border-[#e5b964]/50 px-6 text-sm font-semibold text-coconut-100 transition hover:border-[#f4b942] hover:bg-white/5"
                  @click="share"
                >
                  <UIcon
                    name="i-lucide-share-2"
                    class="size-4 shrink-0"
                  />
                  Partager
                </button>
              </div>
              <p
                class="mt-3 min-h-5 text-center text-xs font-medium text-emerald-400"
                aria-live="polite"
              >
                {{ shareFeedback }}
              </p>
            </section>

            <!-- Tirage effectué / participations closes -->
            <section
              v-else-if="contest.phase !== 'open'"
              class="rounded-3xl border border-[#e5b964]/40 bg-linear-to-b from-[#0f281d] to-[#0a1712] p-8 text-center shadow-[0_30px_80px_-30px_rgba(244,185,66,0.35)]"
            >
              <template v-if="contest.phase === 'drawn'">
                <UIcon
                  name="i-lucide-sparkles"
                  class="mx-auto size-10 text-[#f4b942]"
                />
                <h2 class="mt-3 font-cinzel-deco text-2xl font-bold text-coconut-50 sm:text-3xl">
                  Le tirage a eu lieu !
                </h2>
                <p class="mx-auto mt-3 max-w-md text-sm leading-relaxed text-woodsmoke-200">
                  Tous les participants confirmés ont reçu leur code de gain par e-mail. Pensez à vérifier vos courriers indésirables.
                </p>
              </template>
              <template v-else>
                <UIcon
                  name="i-lucide-flag"
                  class="mx-auto size-10 text-[#f4b942]"
                />
                <h2 class="mt-3 font-cinzel-deco text-2xl font-bold text-coconut-50 sm:text-3xl">
                  Participations closes
                </h2>
                <p class="mx-auto mt-3 max-w-md text-sm leading-relaxed text-woodsmoke-200">
                  Les inscriptions se sont terminées le {{ formatParisDate(contest.endsAt) }}. Le tirage et l’envoi des lots par e-mail arrivent très vite !
                </p>
              </template>
            </section>

            <!-- Confirmation d'envoi -->
            <section
              v-else-if="submitSuccess"
              aria-live="polite"
              class="ticket relative rounded-3xl border-2 border-[#e5b964] bg-coconut-50 p-6 text-prod-primary-content shadow-[0_30px_80px_-25px_rgba(244,185,66,0.55)] sm:p-9"
            >
              <span
                class="ticket-notch ticket-notch--left top-1/2"
                aria-hidden="true"
              />
              <span
                class="ticket-notch ticket-notch--right top-1/2"
                aria-hidden="true"
              />
              <div class="flex items-start gap-4">
                <span class="flex size-12 shrink-0 items-center justify-center rounded-full bg-emerald-100 ring-2 ring-emerald-600/30">
                  <UIcon
                    name="i-lucide-mail-check"
                    class="size-6 text-emerald-800"
                  />
                </span>
                <div>
                  <h2 class="font-cinzel text-xl font-bold text-prod-primary-content">
                    {{ submitSuccess.status === 'already_confirmed' ? 'Participation déjà validée' : 'Vérifiez votre boîte e-mail' }}
                  </h2>
                  <p class="mt-2 text-sm leading-relaxed text-woodsmoke-800">
                    {{ submitSuccess.message }}
                  </p>
                  <p
                    v-if="submitSuccess.status === 'pending_confirmation'"
                    class="mt-3 text-xs text-woodsmoke-700"
                  >
                    Votre participation n’est prise en compte qu’après le clic sur le lien de confirmation envoyé à <strong>{{ email }}</strong>.
                  </p>
                </div>
              </div>
            </section>

            <!-- Formulaire « Billet d'Or » -->
            <section
              v-else
              aria-labelledby="form-title"
              class="ticket relative rounded-3xl border-2 border-[#e5b964] bg-coconut-50 text-prod-primary-content shadow-[0_30px_80px_-25px_rgba(244,185,66,0.55)]"
            >
              <span
                class="ticket-notch ticket-notch--left top-[7.25rem]"
                aria-hidden="true"
              />
              <span
                class="ticket-notch ticket-notch--right top-[7.25rem]"
                aria-hidden="true"
              />

              <!-- Talon du billet -->
              <div class="flex h-[7.25rem] items-center justify-between gap-4 rounded-t-[1.35rem] bg-linear-to-r from-[#f9e7bd] via-[#f4d589] to-[#f9e7bd] px-6 sm:px-9">
                <div>
                  <p class="text-2xs font-bold uppercase tracking-[0.24em] text-[#7a4a10]">
                    Billet d’or · Sestini Pizza
                  </p>
                  <h2
                    id="form-title"
                    class="mt-1 font-cinzel-deco text-xl font-bold text-[#1a1206] sm:text-2xl"
                  >
                    Participer en 30 secondes
                  </h2>
                </div>
                <UIcon
                  name="i-lucide-ticket"
                  class="size-10 shrink-0 -rotate-12 text-[#a36a14]"
                />
              </div>
              <div
                class="mx-6 border-t-2 border-dashed border-[#e5b964] sm:mx-9"
                aria-hidden="true"
              />

              <div class="p-6 sm:p-9">
                <p class="text-sm text-woodsmoke-800">
                  Un lien de confirmation vous sera envoyé par e-mail pour valider votre inscription.
                </p>

                <form
                  class="mt-6 space-y-5"
                  @submit.prevent="submit"
                >
                  <!-- Honeypot anti-bot -->
                  <input
                    v-model="website"
                    type="text"
                    name="website"
                    tabindex="-1"
                    autocomplete="off"
                    aria-hidden="true"
                    class="hidden"
                  >

                  <!-- Choix du village -->
                  <fieldset class="space-y-2.5">
                    <legend class="text-sm font-semibold text-prod-primary-content">
                      Votre emplacement habituel <span class="text-prod-secondary">*</span>
                    </legend>
                    <div class="grid gap-2.5 sm:grid-cols-3">
                      <label
                        v-for="v in contest.villages"
                        :key="v.slug"
                        class="relative flex min-h-[64px] cursor-pointer items-start gap-3 rounded-2xl border-2 p-3.5 transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[#d08b1f]/50 sm:flex-col sm:gap-2"
                        :class="village === v.slug
                          ? 'border-[#d08b1f] bg-[#fdf3d8] shadow-[0_8px_24px_-12px_rgba(208,139,31,0.7)]'
                          : 'border-woodsmoke-200 bg-white hover:border-[#e5b964]'"
                      >
                        <input
                          v-model="village"
                          type="radio"
                          name="village"
                          :value="v.slug"
                          required
                          class="mt-1 size-4 accent-prod-secondary sm:absolute sm:right-3 sm:top-3 sm:mt-0"
                        >
                        <UIcon
                          name="i-lucide-map-pin"
                          class="hidden size-5 text-[#a36a14] sm:block"
                        />
                        <span class="min-w-0">
                          <span class="block text-sm font-semibold text-prod-primary-content">{{ v.label }}</span>
                          <span class="block text-xs text-woodsmoke-700">{{ v.location }}</span>
                        </span>
                      </label>
                    </div>
                  </fieldset>

                  <!-- E-mail -->
                  <div>
                    <label
                      for="contest-email"
                      class="block text-sm font-semibold text-prod-primary-content"
                    >
                      Votre adresse e-mail <span class="text-prod-secondary">*</span>
                    </label>
                    <input
                      id="contest-email"
                      v-model="email"
                      type="email"
                      required
                      autocomplete="email"
                      placeholder="vous@exemple.fr"
                      class="mt-1.5 min-h-[48px] w-full rounded-xl border border-woodsmoke-400 bg-white px-4 py-2.5 text-base text-prod-primary-content placeholder:text-woodsmoke-600 focus:border-[#d08b1f] focus:outline-none focus:ring-2 focus:ring-[#d08b1f]/30 sm:text-sm"
                    >
                    <p class="mt-1 text-xs text-woodsmoke-700">
                      Utilisée pour confirmer votre participation et vous envoyer votre cadeau après le tirage.
                    </p>
                  </div>

                  <!-- Prénom optionnel -->
                  <div>
                    <label
                      for="contest-firstname"
                      class="block text-sm font-semibold text-prod-primary-content"
                    >
                      Votre prénom <span class="font-normal text-woodsmoke-700">(facultatif)</span>
                    </label>
                    <input
                      id="contest-firstname"
                      v-model="firstName"
                      type="text"
                      maxlength="80"
                      autocomplete="given-name"
                      placeholder="Ex. Camille"
                      class="mt-1.5 min-h-[48px] w-full rounded-xl border border-woodsmoke-400 bg-white px-4 py-2.5 text-base text-prod-primary-content placeholder:text-woodsmoke-600 focus:border-[#d08b1f] focus:outline-none focus:ring-2 focus:ring-[#d08b1f]/30 sm:text-sm"
                    >
                  </div>

                  <!-- Case newsletter facultative et décochée par défaut (RGPD strict) -->
                  <div class="rounded-xl border border-woodsmoke-200 bg-white p-4">
                    <label class="flex cursor-pointer items-start gap-3">
                      <input
                        v-model="newsletterOptIn"
                        type="checkbox"
                        class="mt-0.5 size-4 shrink-0 rounded accent-prod-secondary"
                      >
                      <span class="text-xs leading-relaxed text-woodsmoke-800">
                        <strong class="text-prod-primary-content">Facultatif :</strong> je souhaite aussi recevoir par e-mail les cartes de saison, la Pizza du Moment et les actualités du camion Sestini Pizza (désinscription en 1 clic à tout moment). Ce choix est totalement indépendant de votre participation au jeu.
                      </span>
                    </label>
                  </div>

                  <p
                    v-if="submitError"
                    role="alert"
                    class="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-medium text-red-900"
                  >
                    {{ submitError }}
                  </p>

                  <button
                    type="submit"
                    :disabled="submitting"
                    class="btn-fire min-h-[52px] w-full text-sm uppercase tracking-wide disabled:opacity-60"
                    data-track="contest_form_submitted"
                    :data-track-contest="contest.slug"
                  >
                    <UIcon
                      name="i-lucide-gift"
                      class="size-4 shrink-0"
                    />
                    <span class="grid place-items-center [&>*]:col-start-1 [&>*]:row-start-1">
                      <span
                        :class="{ invisible: submitting }"
                        :aria-hidden="submitting ? 'true' : undefined"
                      >Valider ma participation gratuite</span>
                      <span
                        :class="{ invisible: !submitting }"
                        :aria-hidden="submitting ? undefined : 'true'"
                      >Envoi en cours…</span>
                    </span>
                  </button>

                  <p class="text-center text-xs text-woodsmoke-700">
                    Jeu gratuit, sans obligation d’achat ·
                    <NuxtLink
                      :to="`/reglement-jeu/${contest.slug}`"
                      class="font-semibold text-prod-secondary underline underline-offset-2 hover:text-prod-primary-content"
                    >
                      Consulter le règlement complet
                    </NuxtLink>
                  </p>
                </form>
              </div>
            </section>
          </div>

          <div class="text-center text-xs text-woodsmoke-200">
            <NuxtLink
              :to="`/reglement-jeu/${contest.slug}`"
              class="underline underline-offset-2 hover:text-coconut-50"
            >
              Règlement du jeu et protection des données (RGPD)
            </NuxtLink>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
/* Encoches du billet : disques de la couleur du fond de page */
.ticket-notch {
  position: absolute;
  width: 2rem;
  height: 2rem;
  margin-top: -1rem;
  border-radius: 9999px;
  background: #07120d;
  border: 2px solid #e5b964;
}
.ticket-notch--left {
  left: -1rem;
  clip-path: inset(0 0 0 50%);
}
.ticket-notch--right {
  right: -1rem;
  clip-path: inset(0 50% 0 0);
}
</style>
