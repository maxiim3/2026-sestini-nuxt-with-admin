<script setup lang="ts">
import { TIMEZONE } from '~~/shared/domain/constants'
import { formatParisDate, formatParisDateTime, GOOGLE_REVIEW_URL, type PrizeKind } from '~~/shared/domain/contest'

definePageMeta({ i18n: false })
useSeoMeta({
  title: 'Votre cadeau · Sestini Pizza',
  robots: 'noindex',
})

interface PublicGainResponse {
  status: 'valid' | 'redeemed' | 'expired'
  prizeCode: string
  prizeKind: PrizeKind
  prizeLabel: string
  village: string
  villageLabel: string
  firstName: string | null
  maskedEmail: string
  contestSlug: string
  contestTitle: string
  prizeValidUntil: string
  redeemedAt: string | null
}

const route = useRoute()
const code = computed(() => String(route.params.code ?? ''))

const { data: gain, error } = await useFetch<PublicGainResponse>(() => `/api/public/contests/gain/${encodeURIComponent(code.value)}`, {
  key: () => `contest-gain-${code.value}`,
})

// Horloge temps réel (heure de Paris) côté client pour prévenir les captures d'écran
const nowClock = ref<Date | null>(null)
let timer: ReturnType<typeof setInterval> | undefined

onMounted(() => {
  nowClock.value = new Date()
  timer = setInterval(() => {
    nowClock.value = new Date()
  }, 1000)
})

onBeforeUnmount(() => {
  if (timer) clearInterval(timer)
})

const liveTimeParis = computed(() => {
  if (!nowClock.value) return '—:—:—'
  return new Intl.DateTimeFormat('fr-FR', {
    timeZone: TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).format(nowClock.value)
})

const liveDateParis = computed(() => {
  if (!nowClock.value) return ''
  return new Intl.DateTimeFormat('fr-FR', {
    timeZone: TIMEZONE,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(nowClock.value)
})
</script>

<template>
  <div class="bg-prod-base-100 px-4 py-12 text-prod-primary md:py-16">
    <div class="mx-auto max-w-xl space-y-6">
      <section
        v-if="error || !gain"
        class="rounded-2xl bg-prod-primary p-8 text-center text-prod-primary-content shadow-xl"
      >
        <UIcon
          name="i-lucide-search-x"
          class="mx-auto size-11 text-red-800"
        />
        <h1 class="mt-4 font-cinzel text-2xl font-semibold text-prod-primary-content">
          Code de gain introuvable
        </h1>
        <p class="mt-2 text-sm text-woodsmoke-800">
          Vérifiez le lien reçu par e-mail. Si besoin, contactez-nous directement au camion.
        </p>
        <NuxtLink
          to="/"
          class="mt-6 inline-flex min-h-[44px] items-center justify-center rounded-full bg-prod-base-100 px-6 py-2.5 text-sm font-semibold text-prod-primary"
        >
          Retour à l’accueil
        </NuxtLink>
      </section>

      <template v-else>
        <!-- Carte de gain anti-capture -->
        <section class="overflow-hidden rounded-2xl bg-prod-primary text-prod-primary-content shadow-2xl">
          <!-- Bandeau d'état -->
          <div
            class="px-6 py-4 text-center"
            :class="gain.status === 'valid'
              ? 'bg-emerald-800 text-white'
              : gain.status === 'redeemed'
                ? 'bg-woodsmoke-900 text-prod-primary'
                : 'bg-red-900 text-white'"
          >
            <p class="font-cinzel text-xs font-semibold uppercase tracking-[0.2em]">
              <template v-if="gain.status === 'valid'">
                Bon valide · À présenter au camion
              </template>
              <template v-else-if="gain.status === 'redeemed'">
                Bon déjà utilisé
              </template>
              <template v-else>
                Date limite dépassée
              </template>
            </p>
          </div>

          <div class="space-y-6 p-6 text-center sm:p-8">
            <div>
              <p class="font-cinzel text-xs font-semibold uppercase tracking-wider text-prod-secondary">
                {{ gain.contestTitle }} · {{ gain.villageLabel }}
              </p>
              <h1 class="mt-2 font-cinzel text-2xl font-bold text-prod-primary-content sm:text-3xl">
                {{ gain.prizeLabel }}
              </h1>
              <p class="mt-2 text-sm text-woodsmoke-800">
                <template v-if="gain.firstName">
                  Pour <strong>{{ gain.firstName }}</strong> ({{ gain.maskedEmail }})
                </template>
                <template v-else>
                  Titulaire : {{ gain.maskedEmail }}
                </template>
              </p>
            </div>

            <!-- Code personnel -->
            <div class="rounded-xl border-2 border-dashed border-prod-secondary/50 bg-white px-5 py-4">
              <p class="text-xs font-semibold uppercase tracking-widest text-woodsmoke-700">
                Code personnel à usage unique
              </p>
              <p class="mt-1 font-mono text-3xl font-bold tracking-[0.18em] text-prod-primary-content">
                {{ gain.prizeCode }}
              </p>
            </div>

            <!-- Horloge temps réel anti-capture -->
            <div
              aria-live="off"
              class="rounded-xl border border-woodsmoke-300 bg-coconut-100/70 px-4 py-3"
            >
              <div class="flex items-center justify-center gap-2 text-xs font-semibold uppercase tracking-wider text-prod-secondary">
                <span
                  aria-hidden="true"
                  class="inline-block size-2.5 animate-pulse rounded-full bg-emerald-700"
                />
                Horloge en direct (heure de Paris)
              </div>
              <p class="mt-1 font-mono text-2xl font-bold tabular-nums text-prod-primary-content">
                {{ liveTimeParis }}
              </p>
              <p
                v-if="liveDateParis"
                class="text-xs capitalize text-woodsmoke-700"
              >
                {{ liveDateParis }}
              </p>
            </div>

            <!-- Détails validité / retrait -->
            <div class="space-y-1 text-sm text-woodsmoke-800">
              <p v-if="gain.status === 'redeemed' && gain.redeemedAt">
                Lot déjà remis le <strong>{{ formatParisDateTime(gain.redeemedAt) }}</strong>.
              </p>
              <p v-else>
                Valable jusqu’au <strong>{{ formatParisDate(gain.prizeValidUntil) }}</strong> inclus.
              </p>
              <p class="text-xs text-woodsmoke-700">
                Présentez cette page en direct sur votre téléphone au camion (les captures d’écran ne sont pas acceptées). Gratuit, sans obligation d’achat.
              </p>
            </div>

            <div class="flex flex-wrap items-center justify-center gap-3 pt-2">
              <NuxtLink
                to="/nous-trouver"
                class="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-prod-base-100 px-5 py-2.5 text-xs font-semibold uppercase tracking-wide text-prod-primary transition hover:opacity-90"
              >
                Voir les horaires du camion
              </NuxtLink>
              <NuxtLink
                :to="`/reglement-jeu/${gain.contestSlug}`"
                class="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-woodsmoke-400 px-5 py-2.5 text-xs font-semibold uppercase tracking-wide text-prod-primary-content transition hover:bg-coconut-100"
              >
                Règlement
              </NuxtLink>
            </div>
          </div>
        </section>

        <!-- Bloc Avis Google 100 % dissocié & facultatif -->
        <aside
          aria-labelledby="gain-google-review-heading"
          class="rounded-2xl border border-coconut-300/35 bg-prod-base-200/80 p-6 text-prod-primary"
        >
          <p
            id="gain-google-review-heading"
            class="font-cinzel text-xs font-semibold uppercase tracking-wider text-coconut-200"
          >
            Un coup de pouce indépendant du jeu
          </p>
          <p class="mt-2 text-sm leading-relaxed text-prod-primary">
            (Sans lien avec le jeu et totalement facultatif) Si vous avez déjà goûté nos pizzas, un avis sur Google aide beaucoup notre camion artisanal.
          </p>
          <a
            :href="GOOGLE_REVIEW_URL"
            target="_blank"
            rel="noopener noreferrer"
            class="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-full border border-prod-primary/40 bg-prod-base-100 px-5 py-2.5 text-xs font-semibold uppercase tracking-wide text-prod-primary transition hover:border-prod-secondary hover:bg-prod-secondary"
            data-track="google_review_clicked"
            data-track-placement="contest-gain"
          >
            <UIcon
              name="i-lucide-star"
              class="size-4 text-coconut-200"
            />
            Laisser un avis sur Google
          </a>
        </aside>
      </template>
    </div>
  </div>
</template>
