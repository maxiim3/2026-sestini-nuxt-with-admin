<script setup lang="ts">
import { getCityPages } from '~~/shared/domain/city'

defineI18nRoute({ locales: ['fr'] })

const { data } = await useSite()
const brand = useBrand()
const contact = useContact()
const closure = useClosure()
const site = useSiteConfig()

const cityPages = computed(() => (data.value ? getCityPages(data.value) : []))

usePageSeo({
  title: () => `Notre savoir-faire : pâte maturée & feu de bois · ${brand.value.name}`,
  description: 'Depuis 2022 près de Montpellier : pâte maison maturée à froid 24 h à 5 jours, four au feu de bois 450–500 °C, cuisson 80 % et guide de réchauffage.',
  og: 'editorial',
})

useStructuredData('savoir-faire', () => ({
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'AboutPage',
      '@id': `${site.url}/savoir-faire#webpage`,
      'url': `${site.url}/savoir-faire`,
      'name': `Notre savoir-faire — ${brand.value.name}`,
      'inLanguage': 'fr-FR',
      'isPartOf': { '@id': `${site.url}/#website` },
      'about': { '@id': `${site.url}/#restaurant` },
    },
    {
      '@type': 'BreadcrumbList',
      '@id': `${site.url}/savoir-faire#breadcrumb`,
      'itemListElement': [
        { '@type': 'ListItem', 'position': 1, 'name': 'Accueil', 'item': site.url },
        { '@type': 'ListItem', 'position': 2, 'name': 'Notre savoir-faire', 'item': `${site.url}/savoir-faire` },
      ],
    },
  ],
}))
</script>

<template>
  <div class="min-h-screen bg-prod-base-100 pt-24 font-inter text-prod-primary md:pt-32">
    <!-- En-tête -->
    <section class="px-4 pb-12 pt-4 md:pb-16">
      <div class="mx-auto flex max-w-4xl flex-col items-center gap-6 text-center">
        <SiteProdSectionTitle as="h1">
          Notre savoir-faire
        </SiteProdSectionTitle>
        <p class="max-w-3xl text-base leading-relaxed text-prod-primary/90 md:text-lg">
          Depuis 2022, le camion {{ brand.name }} façonne chaque soir près de Montpellier des pizzas artisanales de 31 cm au feu de bois, sur une pâte maison maturée lentement à froid et garnie de produits frais, locaux et de saison.
        </p>

        <div class="grid w-full gap-4 pt-2 sm:grid-cols-3">
          <div class="rounded-lg border border-prod-primary/20 bg-prod-base-200/60 p-5">
            <p class="font-cinzel text-2xl font-bold text-coconut-200">
              24 h à 5 j
            </p>
            <p class="mt-1 text-sm text-prod-primary/90">
              Maturation lente à froid de notre pâte maison
            </p>
          </div>
          <div class="rounded-lg border border-prod-primary/20 bg-prod-base-200/60 p-5">
            <p class="font-cinzel text-2xl font-bold text-coconut-200">
              450–500 °C
            </p>
            <p class="mt-1 text-sm text-prod-primary/90">
              Cuisson vive au feu de bois en ~90 secondes
            </p>
          </div>
          <div class="rounded-lg border border-prod-primary/20 bg-prod-base-200/60 p-5">
            <p class="font-cinzel text-2xl font-bold text-coconut-200">
              31 cm
            </p>
            <p class="mt-1 text-sm text-prod-primary/90">
              Taille unique, calibrée pour l'équilibre pâte &amp; garniture
            </p>
          </div>
        </div>
      </div>
    </section>

    <!-- Pâte maturée, digestibilité et transparence gluten -->
    <section
      aria-labelledby="pate-maturee"
      class="bg-prod-primary px-4 py-14 text-prod-primary-content md:py-20"
    >
      <div class="mx-auto flex max-w-4xl flex-col gap-8">
        <SiteProdSectionTitle
          id="pate-maturee"
          light
        >
          La pâte maturée à froid et sa digestibilité
        </SiteProdSectionTitle>

        <div class="space-y-4 text-sm leading-relaxed text-prod-primary-content/90 sm:text-base">
          <p>
            Notre pâte maison repose au froid au minimum <strong>24 heures</strong>, le plus souvent <strong>48 à 72 heures</strong>, et jusqu'à <strong>5 jours</strong> selon la saison et les fournées. Ce temps long à basse température nous permet d'utiliser très peu de levure et de laisser les enzymes naturellement présentes dans la farine faire leur travail en douceur.
          </p>
          <p>
            Concrètement, cette fermentation lente dégrade une partie des sucres complexes fermentescibles (les <strong>fructanes / FODMAPs</strong>, fréquemment responsables de la sensation de lourdeur et des ballonnements) et assouplit le réseau de pâte. À la sortie du four à bois, la bordure est aérienne, croustillante et nettement plus légère à digérer qu'une pâte poussée en deux heures.
          </p>
        </div>

        <aside
          aria-labelledby="allergenes-gluten"
          class="rounded-lg border-l-4 border-prod-secondary bg-prod-base-100/5 p-5"
        >
          <h3
            id="allergenes-gluten"
            class="flex items-center gap-2 font-cinzel text-base font-semibold uppercase text-prod-primary-content"
          >
            <UIcon
              name="i-lucide-info"
              aria-hidden="true"
              class="size-5 shrink-0 text-prod-secondary"
            />
            <span>Important allergènes : présence de gluten</span>
          </h3>
          <p class="mt-2 text-sm leading-relaxed text-prod-primary-content/90 sm:text-base">
            La maturation lente améliore la digestibilité pour la majorité des mangeurs, mais <strong>elle ne supprime pas le gluten</strong>. Toutes nos pizzas sont préparées avec de la farine de blé et <strong>contiennent du gluten, du lait et du soja</strong> : elles ne conviennent pas aux personnes atteintes de la maladie cœliaque ou d'une allergie au blé.
          </p>
        </aside>
      </div>
    </section>

    <!-- Feu de bois, cuisson 80 %, réchauffage et découpe -->
    <section
      aria-labelledby="feu-et-conseils"
      class="bg-prod-base-100 px-4 py-14 text-prod-primary md:py-20"
    >
      <div class="mx-auto flex max-w-4xl flex-col gap-10">
        <SiteProdSectionTitle id="feu-et-conseils">
          Feu de bois, cuisson 80 % et conseils à la maison
        </SiteProdSectionTitle>

        <div class="grid gap-6 md:grid-cols-2">
          <article class="rounded-lg border border-prod-primary/25 bg-prod-base-200/70 p-6">
            <h3 class="font-cinzel text-lg font-semibold uppercase text-coconut-200">
              Four au feu de bois (~450–500 °C)
            </h3>
            <p class="mt-3 text-sm leading-relaxed text-prod-primary/90 sm:text-base">
              À haute température, la pâte est saisie en environ 90 secondes sans se dessécher. Les ingrédients fragiles (mâche, burrata fraîche, jambon cru, huile d'olive de producteur) sont ajoutés <strong>après cuisson</strong> pour préserver leurs arômes et leurs textures.
            </p>
          </article>

          <article class="rounded-lg border border-prod-primary/25 bg-prod-base-200/70 p-6">
            <h3 class="font-cinzel text-lg font-semibold uppercase text-coconut-200">
              Cuisson à 80 % sur demande
            </h3>
            <p class="mt-3 text-sm leading-relaxed text-prod-primary/90 sm:text-base">
              Vous rentrez à Montpellier ou vous dînez plus tard ? Demandez-nous une <strong>cuisson à 80 %</strong> à la commande : la pizza est précuite au feu de bois, prête à être terminée 2 à 3 minutes dans votre four domestique très chaud.
            </p>
          </article>

          <article class="rounded-lg border border-prod-primary/25 bg-prod-base-200/70 p-6">
            <h3 class="font-cinzel text-lg font-semibold uppercase text-coconut-200">
              Réchauffage : 220–250 °C, 3 min max
            </h3>
            <p class="mt-3 text-sm leading-relaxed text-prod-primary/90 sm:text-base">
              Préchauffez votre four au maximum (<strong>220 à 250 °C</strong>) pendant <strong>15 à 20 minutes</strong>, puis enfournez directement sur grille ou plaque chaude <strong>2 à 3 minutes maximum</strong>. Évitez le micro-ondes et pensez à retirer la mâche, la burrata ou le jaune d'œuf coulant avant d'enfourner.
            </p>
          </article>

          <article class="rounded-lg border border-prod-primary/25 bg-prod-base-200/70 p-6">
            <h3 class="font-cinzel text-lg font-semibold uppercase text-coconut-200">
              Découpe à la demande &amp; conservation
            </h3>
            <p class="mt-3 text-sm leading-relaxed text-prod-primary/90 sm:text-base">
              Nos pizzas ne sont pas prédécoupées par défaut : entières, elles gardent mieux leur chaleur et évitent que la garniture ne détrempe la pâte pendant le trajet (découpe gratuite sur demande). Refroidies, elles se conservent <strong>2 à 3 jours au réfrigérateur</strong> (≤ 4 °C ; 24 h pour œuf coulant, burrata ou mâche) et peuvent se congeler en parts hors salade fraîche.
            </p>
          </article>
        </div>

        <div class="flex flex-col items-center gap-6 pt-2 text-center">
          <div class="flex w-full flex-col items-center justify-center gap-3 md:w-auto md:flex-row">
            <SiteProdActionButton
              v-if="!closure"
              :href="contact.phoneHref"
              variant="primary"
              icon="i-lucide-phone"
              track="call_clicked"
              placement="savoir-faire"
            >
              Appeler
              <br>
              {{ contact.phone }}
            </SiteProdActionButton>

            <SiteProdActionButton
              href="/la-carte"
              variant="secondary"
              icon="i-lucide-utensils"
              placement="savoir-faire"
            >
              Voir
              <br>
              la carte
            </SiteProdActionButton>

            <SiteProdActionButton
              href="/faq"
              variant="secondary"
              icon="i-lucide-help-circle"
              placement="savoir-faire"
            >
              Lire
              <br>
              la FAQ
            </SiteProdActionButton>
          </div>

          <nav
            aria-label="Liens complémentaires"
            class="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-sm text-prod-primary/90"
          >
            <NuxtLink
              to="/montpellier-et-alentours"
              class="underline underline-offset-4 hover:text-coconut-200"
            >
              Montpellier et alentours
            </NuxtLink>
            <span aria-hidden="true">·</span>
            <NuxtLink
              to="/nous-trouver"
              class="underline underline-offset-4 hover:text-coconut-200"
            >
              Où nous trouver
            </NuxtLink>
            <template
              v-for="city in cityPages"
              :key="city.slug"
            >
              <span aria-hidden="true">·</span>
              <NuxtLink
                :to="`/${city.slug}`"
                class="underline underline-offset-4 hover:text-coconut-200"
              >
                {{ city.city }}
              </NuxtLink>
            </template>
          </nav>
        </div>
      </div>
    </section>
  </div>
</template>
