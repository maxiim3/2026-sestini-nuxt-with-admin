<script setup lang="ts">
import { formatParisDate, GOOGLE_REVIEW_URL } from '~~/shared/domain/contest'

definePageMeta({ i18n: false })
useSeoMeta({
  title: 'Confirmation de participation · Sestini Pizza',
  robots: 'noindex',
})

interface ConfirmResponse {
  status: 'confirmed' | 'already_confirmed'
  contest: {
    slug: string
    title: string
    endsAt: string
    prizeValidUntil: string
  }
  entry: {
    firstName: string | null
    village: string
    villageLabel: string
    newsletterOptIn: boolean
    confirmedAt: string
  }
}

const route = useRoute()
const token = computed(() => String(route.params.token ?? ''))

const { data, error } = await useFetch<ConfirmResponse>(() => `/api/public/contests/confirm/${encodeURIComponent(token.value)}`, {
  key: () => `contest-confirm-${token.value}`,
})
</script>

<template>
  <div class="bg-prod-base-100 px-4 py-12 text-prod-primary md:py-16">
    <div class="mx-auto max-w-xl space-y-6">
      <section
        v-if="error || !data"
        class="rounded-2xl bg-prod-primary p-8 text-center text-prod-primary-content shadow-xl"
      >
        <UIcon
          name="i-lucide-circle-x"
          class="mx-auto size-11 text-red-800"
        />
        <h1 class="mt-4 font-cinzel text-2xl font-semibold text-prod-primary-content">
          Lien invalide ou expiré
        </h1>
        <p class="mt-2 text-sm text-woodsmoke-800">
          Ce lien de confirmation ne correspond à aucune participation en attente. Si vous avez demandé un nouveau lien, utilisez le dernier e-mail reçu.
        </p>
        <NuxtLink
          to="/"
          class="mt-6 inline-flex min-h-[44px] items-center justify-center rounded-full bg-prod-base-100 px-6 py-2.5 text-sm font-semibold text-prod-primary transition hover:opacity-90"
        >
          Retour à l’accueil
        </NuxtLink>
      </section>

      <template v-else>
        <!-- Bloc 1 : Confirmation du jeu -->
        <section class="rounded-2xl bg-prod-primary p-6 text-center text-prod-primary-content shadow-xl sm:p-8">
          <UIcon
            name="i-lucide-circle-check-big"
            class="mx-auto size-12 text-emerald-800"
          />
          <p class="mt-3 font-cinzel text-xs font-semibold uppercase tracking-[0.2em] text-prod-secondary">
            {{ data.contest.title }}
          </p>
          <h1 class="mt-2 font-cinzel text-2xl font-semibold text-prod-primary-content">
            {{ data.status === 'already_confirmed' ? 'Votre participation était déjà validée !' : 'Votre participation est validée !' }}
          </h1>
          <p class="mt-3 text-sm leading-relaxed text-woodsmoke-800">
            <template v-if="data.entry.firstName">
              Merci <strong>{{ data.entry.firstName }}</strong>, vous êtes inscrit(e)
            </template>
            <template v-else>
              Merci, vous êtes inscrit(e)
            </template>
            pour l’emplacement de <strong>{{ data.entry.villageLabel }}</strong>.
          </p>
          <p class="mt-2 text-sm text-woodsmoke-800">
            Après la clôture le <strong>{{ formatParisDate(data.contest.endsAt) }}</strong>, vous recevrez par e-mail votre carte de gain personnelle à présenter au camion jusqu’au <strong>{{ formatParisDate(data.contest.prizeValidUntil) }}</strong>.
          </p>
          <p
            v-if="data.entry.newsletterOptIn"
            class="mt-3 text-xs text-woodsmoke-700"
          >
            Conformément à votre choix, vous recevrez également les actualités du camion (désinscription en 1 clic).
          </p>

          <div class="mt-6 flex flex-wrap items-center justify-center gap-3">
            <NuxtLink
              to="/la-carte"
              class="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-prod-base-100 px-5 py-2.5 text-xs font-semibold uppercase tracking-wide text-prod-primary transition hover:opacity-90"
            >
              Découvrir la carte
            </NuxtLink>
            <NuxtLink
              :to="`/reglement-jeu/${data.contest.slug}`"
              class="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-woodsmoke-400 px-5 py-2.5 text-xs font-semibold uppercase tracking-wide text-prod-primary-content transition hover:bg-coconut-100"
            >
              Règlement du jeu
            </NuxtLink>
          </div>
        </section>

        <!-- Bloc 2 : Avis Google 100 % dissocié & facultatif (conforme Google Business Profile) -->
        <aside
          aria-labelledby="google-review-heading"
          class="rounded-2xl border border-coconut-300/35 bg-prod-base-200/80 p-6 text-prod-primary"
        >
          <p
            id="google-review-heading"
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
            class="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-full border border-prod-primary/40 bg-prod-base-100 px-5 py-2.5 text-xs font-semibold uppercase tracking-wide text-prod-primary transition hover:bg-prod-secondary hover:border-prod-secondary"
            data-track="google_review_clicked"
            data-track-placement="contest-confirm"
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
