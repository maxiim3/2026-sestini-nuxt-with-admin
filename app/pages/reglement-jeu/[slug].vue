<script setup lang="ts">
import {
  CONTEST_VILLAGE_LABELS,
  CONTEST_VILLAGES,
  PRIZE_ESTIMATED_VALUES,
  PRIZE_LABELS,
  type PrizePlan,
} from '~~/shared/domain/contest'
import { formatParisDate, formatParisDateTime } from '~~/shared/domain/dates'

definePageMeta({ i18n: false })

interface PublicContestResponse {
  slug: string
  title: string
  tagline: string
  startsAt: string
  endsAt: string
  prizeValidUntil: string
  allWin: boolean
  prizePlan: PrizePlan
}

const villageLabels = CONTEST_VILLAGES.map(village => CONTEST_VILLAGE_LABELS[village]).join(', ')

const route = useRoute()
const slug = computed(() => String(route.params.slug ?? ''))

const { data: contest } = await useFetch<PublicContestResponse>(() => `/api/public/contests/${encodeURIComponent(slug.value)}`, {
  key: () => `contest-rules-${slug.value}`,
})
const { contact } = useSiteSettings()

useSeoMeta({
  title: () => contest.value ? `Règlement · ${contest.value.title} · Sestini Pizza` : 'Règlement du jeu · Sestini Pizza',
  description: 'Règlement complet du jeu concours gratuit sans obligation d’achat organisé par Sestini Pizza.',
  robots: 'noindex',
})
</script>

<template>
  <div class="bg-prod-base-100 px-4 py-12 text-prod-primary md:py-16">
    <article class="mx-auto max-w-3xl rounded-2xl bg-prod-primary p-6 text-prod-primary-content shadow-xl sm:p-10">
      <p class="font-cinzel text-xs font-semibold uppercase tracking-[0.2em] text-prod-secondary">
        Règlement officiel · Gratuit, sans obligation d’achat
      </p>
      <h1 class="mt-2 font-cinzel text-2xl font-bold text-prod-primary-content sm:text-3xl">
        {{ contest?.title ?? 'Le grand jeu Sestini Pizza' }}
      </h1>

      <div class="mt-8 space-y-6 text-sm leading-relaxed text-woodsmoke-800">
        <section>
          <h2 class="font-cinzel text-base font-semibold text-prod-primary-content">
            Article 1 — Organisateur
          </h2>
          <p class="mt-2">
            Le présent jeu gratuit et sans obligation d’achat est organisé par <strong>Sestini Pizza</strong>
            <template v-if="contact.company">
              ({{ contact.company }})
            </template><template v-if="contact.siret">
              , immatriculée sous le numéro SIRET <strong>{{ contact.siret }}</strong>
            </template><template v-if="contact.address">
              , domiciliée au {{ contact.address }}
            </template>.
            Contact : {{ contact.email }} · Téléphone : {{ contact.phone }}.
          </p>
          <p
            v-if="!contact.siret || !contact.address"
            class="mt-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950"
          >
            Mentions complémentaires (n° SIRET à 14 chiffres et adresse du siège social) : à compléter dans <code>/atelier/reglages</code> avant l’ouverture officielle.
          </p>
        </section>

        <section>
          <h2 class="font-cinzel text-base font-semibold text-prod-primary-content">
            Article 2 — Nature du jeu et calendrier
          </h2>
          <p class="mt-2">
            Il s’agit d’un jeu commercial promotionnel <strong>entièrement gratuit et sans obligation d’achat</strong>.
            <template v-if="contest">
              Les participations sont ouvertes du <strong>{{ formatParisDateTime(contest.startsAt) }}</strong> au <strong>{{ formatParisDateTime(contest.endsAt) }}</strong> (heure de Paris).
            </template>
          </p>
          <p class="mt-2">
            Le jeu est ouvert à toute personne physique majeure résidant en France métropolitaine, à l’exclusion des membres de l’équipe organisatrice et de leurs familles directes.
          </p>
        </section>

        <section>
          <h2 class="font-cinzel text-base font-semibold text-prod-primary-content">
            Article 3 — Modalités de participation
          </h2>
          <p class="mt-2">
            Pour participer, le joueur remplit le formulaire dédié en sélectionnant son emplacement habituel parmi les 3 villages desservis ({{ villageLabels }}), renseigne une adresse e-mail valide, puis clique sur le lien de confirmation reçu par e-mail (double opt-in).
          </p>
          <p class="mt-2">
            <strong>Limite :</strong> une (1) seule participation par personne (même adresse e-mail normalisée), tous emplacements confondus. Les adresses jetables et alias contenant le signe « + » sont refusés afin de garantir l’équité du tirage.
          </p>
          <p class="mt-2">
            Aucune autre action (achat, abonnement à la newsletter ou publication d’un avis en ligne) n’est exigée ni ne confère de chance supplémentaire.
          </p>
        </section>

        <section>
          <h2 class="font-cinzel text-base font-semibold text-prod-primary-content">
            Article 4 — Lots mis en jeu (sans alcool) et valeur estimée
          </h2>
          <p class="mt-2">
            Un tirage aléatoire cryptographique indépendant est effectué pour chacun des trois emplacements ({{ villageLabels }}). Aucune boisson alcoolisée n’est incluse dans les dotations.
          </p>
          <ul class="mt-2 list-disc space-y-1.5 pl-5">
            <li>
              <strong>{{ contest?.prizePlan.pizzas3 ?? 1 }} × {{ PRIZE_LABELS.pizzas3 }}</strong> par village — valeur commerciale estimée : {{ PRIZE_ESTIMATED_VALUES.pizzas3 }}.
            </li>
            <li>
              <strong>{{ contest?.prizePlan.pizza1 ?? 1 }} × {{ PRIZE_LABELS.pizza1 }}</strong> par village — valeur commerciale estimée : {{ PRIZE_ESTIMATED_VALUES.pizza1 }}.
            </li>
            <li v-if="contest?.allWin ?? true">
              <strong>Pour tous les autres participants confirmés :</strong> {{ PRIZE_LABELS.stamp1 }} — valeur commerciale estimée : {{ PRIZE_ESTIMATED_VALUES.stamp1 }}.
            </li>
          </ul>
          <p class="mt-2">
            Les lots ne sont ni échangeables contre des espèces, ni remboursables, ni cumulables avec d’autres offres promotionnelles.
          </p>
        </section>

        <section>
          <h2 class="font-cinzel text-base font-semibold text-prod-primary-content">
            Article 5 — Attribution et retrait des lots
          </h2>
          <p class="mt-2">
            À l’issue du tirage, chaque gagnant reçoit par e-mail un lien personnel vers sa carte de gain portant un code unique (<code>XXXX-XXXX</code>) accompagné d’une horloge en direct.
          </p>
          <p class="mt-2">
            Le lot est à retirer directement au camion Sestini Pizza sur présentation de la page de gain en direct sur smartphone (les captures d’écran ne sont pas acceptées ; code à usage unique)
            <template v-if="contest">
              jusqu’au <strong>{{ formatParisDate(contest.prizeValidUntil) }}</strong> inclus. Passé cette date, le lot est définitivement perdu.
            </template>
          </p>
        </section>

        <section>
          <h2 class="font-cinzel text-base font-semibold text-prod-primary-content">
            Article 6 — Données personnelles (RGPD)
          </h2>
          <p class="mt-2">
            Les données collectées (adresse e-mail, prénom facultatif, village choisi, horodatage du consentement) sont traitées par Sestini Pizza exclusivement pour la gestion du jeu, la prévention de la fraude et la remise des lots (base légale : exécution du présent règlement).
          </p>
          <p class="mt-2">
            L’inscription aux actualités par e-mail fait l’objet d’une case à cocher distincte, facultative et décochée par défaut. Si vous ne cochez pas cette case, votre adresse e-mail n’est pas ajoutée à la liste de diffusion et sera supprimée ou anonymisée au plus tard trois (3) mois après la date limite de retrait des lots.
          </p>
          <p class="mt-2">
            Conformément au RGPD et à la loi Informatique et Libertés, vous disposez d’un droit d’accès, de rectification, d’effacement et d’opposition en écrivant à <strong>{{ contact.email }}</strong>, ainsi que du droit d’introduire une réclamation auprès de la CNIL (cnil.fr).
          </p>
        </section>
      </div>

      <div class="mt-8 flex flex-wrap items-center gap-3 border-t border-woodsmoke-300 pt-6">
        <NuxtLink
          v-if="contest"
          :to="`/jeu/${contest.slug}`"
          class="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-prod-secondary px-5 py-2.5 text-xs font-semibold uppercase tracking-wide text-prod-primary transition hover:bg-coconut-700"
        >
          Retour au jeu
        </NuxtLink>
        <NuxtLink
          to="/"
          class="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-woodsmoke-400 px-5 py-2.5 text-xs font-semibold uppercase tracking-wide text-prod-primary-content transition hover:bg-coconut-100"
        >
          Accueil
        </NuxtLink>
      </div>
    </article>
  </div>
</template>
