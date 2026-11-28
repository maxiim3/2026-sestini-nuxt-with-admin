<script setup lang="ts">
import { formatParisDate } from '~~/shared/domain/contest'

definePageMeta({ i18n: false })
useSeoMeta({
  title: 'Confirmation de participation · Sestini Pizza',
  robots: 'noindex',
})

interface ConfirmPreviewResponse {
  status: 'pending' | 'already_confirmed' | 'confirmed'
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
    confirmedAt: string | null
  }
}

const route = useRoute()
const token = computed(() => String(route.params.token ?? ''))

const { data, error } = await useFetch<ConfirmPreviewResponse>(() => `/api/public/contests/confirm/${encodeURIComponent(token.value)}`, {
  key: () => `contest-confirm-${token.value}`,
})

const state = ref<ConfirmPreviewResponse | null>(data.value ?? null)
watch(data, (val) => {
  if (val) state.value = val
})

const confirming = ref(false)
const confirmError = ref('')

async function confirmParticipation() {
  if (confirming.value || !token.value) return
  confirming.value = true
  confirmError.value = ''
  try {
    state.value = await $fetch<ConfirmPreviewResponse>(`/api/public/contests/confirm/${encodeURIComponent(token.value)}`, {
      method: 'POST',
    })
  }
  catch (err) {
    const e = err as { data?: { statusMessage?: string } }
    confirmError.value = e.data?.statusMessage ?? 'Impossible de valider votre participation. Réessayez.'
  }
  finally {
    confirming.value = false
  }
}
</script>

<template>
  <div class="bg-prod-base-100 px-4 py-12 text-prod-primary md:py-16">
    <div class="mx-auto max-w-xl space-y-6">
      <section
        v-if="error || !state"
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

      <!-- Étape 1 : clic humain explicite (protège le double opt-in contre les préchargements antivirus/Safe Links) -->
      <section
        v-else-if="state.status === 'pending'"
        class="rounded-2xl bg-prod-primary p-6 text-center text-prod-primary-content shadow-xl sm:p-8"
      >
        <UIcon
          name="i-lucide-mail-check"
          class="mx-auto size-12 text-prod-secondary"
        />
        <p class="mt-3 font-cinzel text-xs font-semibold uppercase tracking-[0.2em] text-prod-secondary">
          {{ state.contest.title }}
        </p>
        <h1 class="mt-2 font-cinzel text-2xl font-semibold text-prod-primary-content">
          Dernière étape : confirmez votre participation
        </h1>
        <p class="mt-3 text-sm leading-relaxed text-woodsmoke-800">
          <template v-if="state.entry.firstName">
            Bonjour <strong>{{ state.entry.firstName }}</strong>, cliquez
          </template>
          <template v-else>
            Cliquez
          </template>
          sur le bouton ci-dessous pour valider définitivement votre inscription sur l’emplacement de <strong>{{ state.entry.villageLabel }}</strong>.
        </p>
        <p
          v-if="state.entry.newsletterOptIn"
          class="mt-2 text-xs text-woodsmoke-700"
        >
          Vous avez également coché l’inscription facultative aux actualités du camion (désinscription en 1 clic).
        </p>

        <p
          v-if="confirmError"
          role="alert"
          class="mt-4 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-900"
        >
          {{ confirmError }}
        </p>

        <div class="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            :disabled="confirming"
            class="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-full bg-prod-secondary px-7 py-3 text-sm font-semibold uppercase tracking-wide text-prod-primary transition hover:bg-coconut-700 disabled:cursor-not-allowed disabled:opacity-60"
            @click="confirmParticipation"
          >
            {{ confirming ? 'Validation…' : 'Confirmer ma participation' }}
          </button>
        </div>
      </section>

      <!-- Étape 2 : Participation confirmée -->
      <section
        v-else
        class="rounded-2xl bg-prod-primary p-6 text-center text-prod-primary-content shadow-xl sm:p-8"
      >
        <UIcon
          name="i-lucide-circle-check-big"
          class="mx-auto size-12 text-emerald-800"
        />
        <p class="mt-3 font-cinzel text-xs font-semibold uppercase tracking-[0.2em] text-prod-secondary">
          {{ state.contest.title }}
        </p>
        <h1 class="mt-2 font-cinzel text-2xl font-semibold text-prod-primary-content">
          {{ state.status === 'already_confirmed' ? 'Votre participation était déjà validée !' : 'Votre participation est validée !' }}
        </h1>
        <p class="mt-3 text-sm leading-relaxed text-woodsmoke-800">
          <template v-if="state.entry.firstName">
            Merci <strong>{{ state.entry.firstName }}</strong>, vous êtes inscrit(e)
          </template>
          <template v-else>
            Merci, vous êtes inscrit(e)
          </template>
          pour l’emplacement de <strong>{{ state.entry.villageLabel }}</strong>.
        </p>
        <p class="mt-2 text-sm text-woodsmoke-800">
          Après la clôture le <strong>{{ formatParisDate(state.contest.endsAt) }}</strong>, vous recevrez par e-mail votre carte de gain personnelle à présenter au camion jusqu’au <strong>{{ formatParisDate(state.contest.prizeValidUntil) }}</strong>.
        </p>
        <p
          v-if="state.entry.newsletterOptIn"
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
            :to="`/reglement-jeu/${state.contest.slug}`"
            class="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-woodsmoke-400 px-5 py-2.5 text-xs font-semibold uppercase tracking-wide text-prod-primary-content transition hover:bg-coconut-100"
          >
            Règlement du jeu
          </NuxtLink>
        </div>
      </section>
    </div>
  </div>
</template>
