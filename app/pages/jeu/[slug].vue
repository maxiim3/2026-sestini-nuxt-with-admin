<script setup lang="ts">
import {
  formatParisDate,
  PRIZE_LABELS,
  type ContestPhase,
  type ContestVillage,
  type PrizePlan,
} from '~~/shared/domain/contest'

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

const { data: contest, error } = await useFetch<PublicContestResponse>(() => `/api/public/contests/${encodeURIComponent(slug.value)}`, {
  key: () => `public-contest-${slug.value}`,
})

useSeoMeta({
  title: () => contest.value ? `${contest.value.title} · Sestini Pizza` : 'Jeu concours · Sestini Pizza',
  description: () => contest.value
    ? `${contest.value.title} — ${contest.value.tagline} Gratuit, sans obligation d’achat.`
    : 'Jeu gratuit sans obligation d’achat Sestini Pizza.',
  robots: 'noindex',
})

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
  }
  catch (err) {
    const e = err as { data?: { statusMessage?: string, message?: string }, statusMessage?: string }
    submitError.value = e.data?.statusMessage ?? e.statusMessage ?? 'Impossible d’enregistrer votre participation pour le moment.'
  }
  finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="bg-prod-base-100 px-4 py-12 text-prod-primary md:py-16">
    <div class="mx-auto max-w-2xl">
      <div
        v-if="error || !contest"
        class="rounded-2xl border border-prod-base-300 bg-prod-base-200/70 p-8 text-center"
      >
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
          class="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-prod-primary px-6 py-2.5 text-sm font-semibold text-prod-primary-content transition hover:bg-coconut-100"
        >
          Retour à l’accueil
        </NuxtLink>
      </div>

      <div
        v-else
        class="space-y-8"
      >
        <!-- En-tête du jeu -->
        <header class="text-center">
          <p class="font-cinzel text-xs font-semibold uppercase tracking-[0.22em] text-coconut-200">
            Gratuit · Sans obligation d’achat
          </p>
          <div class="mt-3">
            <SiteProdSectionTitle as="h1">
              {{ contest.title }}
            </SiteProdSectionTitle>
          </div>
          <p class="mt-3 text-lg font-medium text-prod-primary">
            {{ contest.tagline }}
          </p>
          <p class="mt-2 text-sm text-woodsmoke-200">
            Du {{ formatParisDate(contest.startsAt) }} au {{ formatParisDate(contest.endsAt) }} (heure de Paris) ·
            Retrait des lots au camion jusqu’au {{ formatParisDate(contest.prizeValidUntil) }}.
          </p>
        </header>

        <!-- Dotation par village (sans alcool) -->
        <section
          aria-labelledby="lots-title"
          class="rounded-2xl border border-coconut-300/30 bg-prod-base-200/60 p-6"
        >
          <h2
            id="lots-title"
            class="font-cinzel text-sm font-semibold uppercase tracking-wider text-coconut-200"
          >
            Lots attribués dans chacun des 3 villages
          </h2>
          <ul class="mt-4 space-y-2.5 text-sm text-prod-primary">
            <li class="flex items-start gap-2.5">
              <UIcon
                name="i-lucide-trophy"
                class="mt-0.5 size-4 shrink-0 text-coconut-200"
              />
              <span><strong>{{ contest.prizePlan.pizzas3 }} ×</strong> {{ PRIZE_LABELS.pizzas3 }} par village</span>
            </li>
            <li class="flex items-start gap-2.5">
              <UIcon
                name="i-lucide-pizza"
                class="mt-0.5 size-4 shrink-0 text-coconut-200"
              />
              <span><strong>{{ contest.prizePlan.pizza1 }} ×</strong> {{ PRIZE_LABELS.pizza1 }} par village</span>
            </li>
            <li
              v-if="contest.allWin"
              class="flex items-start gap-2.5"
            >
              <UIcon
                name="i-lucide-gift"
                class="mt-0.5 size-4 shrink-0 text-coconut-200"
              />
              <span><strong>Pour tous les autres participants confirmés :</strong> {{ PRIZE_LABELS.stamp1 }}</span>
            </li>
          </ul>
          <p class="mt-3 text-xs text-woodsmoke-200">
            Une seule participation par personne, tous emplacements confondus. Tirage indépendant pour Pignan, Vic-la-Gardiole et Villeneuve-lès-Maguelone.
          </p>
        </section>

        <!-- État hors fenêtre d'ouverture -->
        <section
          v-if="contest.phase !== 'open'"
          class="rounded-2xl border border-prod-base-300 bg-prod-primary p-6 text-center text-prod-primary-content shadow-lg"
        >
          <template v-if="contest.phase === 'upcoming'">
            <UIcon
              name="i-lucide-clock"
              class="mx-auto size-9 text-prod-secondary"
            />
            <h2 class="mt-3 font-cinzel text-xl font-semibold text-prod-primary-content">
              Ouverture très bientôt
            </h2>
            <p class="mt-2 text-sm text-woodsmoke-800">
              Les participations ouvriront le <strong>{{ formatParisDate(contest.startsAt) }}</strong> (heure de Paris).
            </p>
          </template>

          <template v-else-if="contest.phase === 'drawn'">
            <UIcon
              name="i-lucide-sparkles"
              class="mx-auto size-9 text-prod-secondary"
            />
            <h2 class="mt-3 font-cinzel text-xl font-semibold text-prod-primary-content">
              Le tirage a eu lieu !
            </h2>
            <p class="mt-2 text-sm text-woodsmoke-800">
              Tous les participants confirmés ont reçu leur code de gain par e-mail. Pensez à vérifier vos courriers indésirables.
            </p>
          </template>

          <template v-else>
            <UIcon
              name="i-lucide-flag"
              class="mx-auto size-9 text-prod-secondary"
            />
            <h2 class="mt-3 font-cinzel text-xl font-semibold text-prod-primary-content">
              Participations closes
            </h2>
            <p class="mt-2 text-sm text-woodsmoke-800">
              Les inscriptions se sont terminées le {{ formatParisDate(contest.endsAt) }}. Le tirage et l’envoi des lots par e-mail arrivent très vite !
            </p>
          </template>
        </section>

        <!-- Confirmation d'envoi -->
        <section
          v-else-if="submitSuccess"
          aria-live="polite"
          class="rounded-2xl border border-emerald-700/30 bg-prod-primary p-6 text-prod-primary-content shadow-lg sm:p-8"
        >
          <div class="flex items-start gap-3">
            <UIcon
              name="i-lucide-mail-check"
              class="mt-0.5 size-7 shrink-0 text-emerald-800"
            />
            <div>
              <h2 class="font-cinzel text-xl font-semibold text-prod-primary-content">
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

        <!-- Formulaire de participation -->
        <section
          v-else
          aria-labelledby="form-title"
          class="rounded-2xl bg-prod-primary p-6 text-prod-primary-content shadow-xl sm:p-8"
        >
          <h2
            id="form-title"
            class="font-cinzel text-lg font-semibold text-prod-primary-content"
          >
            Participer en 30 secondes
          </h2>
          <p class="mt-1 text-sm text-woodsmoke-800">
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
              <div class="grid gap-2.5">
                <label
                  v-for="v in contest.villages"
                  :key="v.slug"
                  class="flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition"
                  :class="village === v.slug
                    ? 'border-prod-secondary bg-coconut-100/80 ring-2 ring-prod-secondary/30'
                    : 'border-woodsmoke-300 bg-white hover:border-prod-accent'"
                >
                  <input
                    v-model="village"
                    type="radio"
                    name="village"
                    :value="v.slug"
                    required
                    class="mt-1 size-4 accent-prod-secondary"
                  >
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
                class="mt-1.5 min-h-[46px] w-full rounded-xl border border-woodsmoke-400 bg-white px-4 py-2.5 text-sm text-prod-primary-content placeholder:text-woodsmoke-600 focus:border-prod-secondary focus:outline-none focus:ring-2 focus:ring-prod-secondary/30"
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
                class="mt-1.5 min-h-[46px] w-full rounded-xl border border-woodsmoke-400 bg-white px-4 py-2.5 text-sm text-prod-primary-content placeholder:text-woodsmoke-600 focus:border-prod-secondary focus:outline-none focus:ring-2 focus:ring-prod-secondary/30"
              >
            </div>

            <!-- Case newsletter facultative et décochée par défaut (RGPD strict) -->
            <div class="rounded-xl border border-woodsmoke-300 bg-white p-4">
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
              class="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-prod-secondary px-6 py-3 text-sm font-semibold uppercase tracking-wide text-prod-primary transition hover:bg-coconut-700 disabled:opacity-60"
              data-track="contest_form_submitted"
              :data-track-contest="contest.slug"
            >
              <UIcon
                name="i-lucide-gift"
                class="size-4"
              />
              {{ submitting ? 'Envoi en cours…' : 'Valider ma participation gratuite' }}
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
        </section>

        <div class="text-center text-xs text-woodsmoke-200">
          <NuxtLink
            :to="`/reglement-jeu/${contest.slug}`"
            class="underline underline-offset-2 hover:text-prod-primary"
          >
            Règlement du jeu et protection des données (RGPD)
          </NuxtLink>
        </div>
      </div>
    </div>
  </div>
</template>
