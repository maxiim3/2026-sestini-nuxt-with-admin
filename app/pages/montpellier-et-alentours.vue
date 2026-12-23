<script setup lang="ts">
import { getCityPages } from '~~/shared/domain/city'

defineI18nRoute({ locales: ['fr'] })

const { data } = await useSite()
const brand = useBrand()
const contact = useContact()
const closure = useClosure()
const site = useSiteConfig()

const cityPages = computed(() => (data.value ? getCityPages(data.value) : []))

const driveTimes = [
  {
    sector: 'Montpellier — Ovalie / Croix d\'Argent',
    pignan: '10–15 min',
    villeneuve: '10–15 min',
    vic: '18–25 min',
  },
  {
    sector: 'Montpellier — Près d\'Arènes / Sud',
    pignan: '15–20 min',
    villeneuve: '10–15 min',
    vic: '15–20 min',
  },
  {
    sector: 'Montpellier — Centre / Comédie',
    pignan: '20–25 min',
    villeneuve: '15–20 min',
    vic: '20–25 min',
  },
  {
    sector: 'Saint-Jean-de-Védas',
    pignan: '10–12 min',
    villeneuve: '12–15 min',
    vic: '15–20 min',
  },
  {
    sector: 'Lattes / Maurin',
    pignan: '20–25 min',
    villeneuve: '5–15 min',
    vic: '15–20 min',
  },
  {
    sector: 'Communes limitrophes (Lavérune, Saussan, Cournonterral, Fabrègues, Mireval, Frontignan)',
    pignan: '5–10 min',
    villeneuve: '5–10 min',
    vic: '5–10 min',
  },
]

usePageSeo({
  title: () => `Pizzas au feu de bois autour de Montpellier · ${brand.value.name}`,
  description: 'Camion pizza au feu de bois au sud-ouest de Montpellier : emplacements à Pignan, Vic-la-Gardiole et Villeneuve-lès-Maguelone, horaires et trajets réels.',
  og: 'editorial',
})

useStructuredData('montpellier-alentours', () => ({
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'CollectionPage',
      '@id': `${site.url}/montpellier-et-alentours#webpage`,
      'url': `${site.url}/montpellier-et-alentours`,
      'name': `Pizzas au feu de bois autour de Montpellier — ${brand.value.name}`,
      'inLanguage': 'fr-FR',
      'isPartOf': { '@id': `${site.url}/#website` },
      'about': { '@id': `${site.url}/#restaurant` },
      'hasPart': cityPages.value.map(city => ({ '@id': `${site.url}/${city.slug}#restaurant` })),
    },
    {
      '@type': 'BreadcrumbList',
      '@id': `${site.url}/montpellier-et-alentours#breadcrumb`,
      'itemListElement': [
        { '@type': 'ListItem', 'position': 1, 'name': 'Accueil', 'item': site.url },
        { '@type': 'ListItem', 'position': 2, 'name': 'Montpellier et alentours', 'item': `${site.url}/montpellier-et-alentours` },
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
          Pizzas au feu de bois autour de Montpellier
        </SiteProdSectionTitle>
        <p class="max-w-3xl text-base leading-relaxed text-prod-primary/90 md:text-lg">
          Le camion {{ brand.name }} ne stationne pas dans le centre de Montpellier : il vous retrouve au sud-ouest de la métropole, à 10–15 minutes des quartiers sud et ouest (Ovalie, Croix d'Argent, Près d'Arènes), 15–25 minutes du centre-ville et 5–10 minutes des communes limitrophes.
        </p>

        <div class="w-full max-w-2xl">
          <SiteTonightBanner placement="montpellier-alentours" />
        </div>

        <div class="flex w-full flex-col items-center justify-center gap-3 md:w-auto md:flex-row">
          <SiteProdActionButton
            v-if="!closure"
            :href="contact.phoneHref"
            variant="primary"
            icon="i-lucide-phone"
            track="call_clicked"
            placement="montpellier-alentours"
          >
            Appeler
            <br>
            {{ contact.phone }}
          </SiteProdActionButton>

          <SiteProdActionButton
            href="/la-carte"
            variant="secondary"
            icon="i-lucide-utensils"
            placement="montpellier-alentours"
          >
            Voir
            <br>
            la carte
          </SiteProdActionButton>

          <SiteProdActionButton
            href="/nous-trouver"
            variant="secondary"
            icon="i-lucide-map-pin"
            placement="montpellier-alentours"
          >
            Planning
            <br>
            en direct
          </SiteProdActionButton>
        </div>
      </div>
    </section>

    <!-- Semaine type dynamique issue de useSite() -->
    <section
      aria-labelledby="semaine-type"
      class="bg-prod-primary px-4 py-14 text-prod-primary-content md:py-20"
    >
      <div class="mx-auto flex max-w-4xl flex-col items-center gap-8">
        <SiteProdSectionTitle
          id="semaine-type"
          light
        >
          Nos emplacements de la semaine
        </SiteProdSectionTitle>
        <p class="max-w-2xl text-center text-sm leading-relaxed text-prod-primary-content/85 sm:text-base">
          Vente à emporter uniquement, avec stationnement gratuit devant le camion. Pensez à consulter le planning du soir avant de venir en cas d'exception ou de vacances.
        </p>

        <div class="grid w-full gap-6 md:grid-cols-3">
          <article
            v-for="city in cityPages"
            :key="city.slug"
            class="flex flex-col justify-between gap-4 rounded-lg border border-prod-base-100/20 bg-white/60 p-6"
          >
            <div class="space-y-3">
              <h3 class="font-cinzel text-lg font-semibold uppercase text-prod-primary-content">
                <NuxtLink
                  :to="`/${city.slug}`"
                  class="underline-offset-4 hover:underline"
                >
                  {{ city.city }}
                </NuxtLink>
              </h3>
              <ul class="space-y-1 text-sm font-medium">
                <li
                  v-for="d in city.days"
                  :key="d.dayName"
                >
                  <span class="capitalize">{{ d.dayName }}</span> :
                  <span class="font-semibold text-prod-accent">dès {{ d.openingLabel }}</span>
                </li>
              </ul>
              <address class="text-xs not-italic leading-relaxed text-prod-primary-content/85 sm:text-sm">
                <p
                  v-if="city.location.name"
                  class="font-semibold"
                >
                  {{ city.location.name }}
                </p>
                <p>{{ city.location.address }}</p>
                <p>{{ city.location.zip }} {{ city.city }}</p>
              </address>
              <p class="text-xs leading-relaxed text-prod-primary-content/80">
                {{ city.local.montpellierDriveTime }}
              </p>
            </div>

            <div class="flex flex-wrap items-center gap-3 pt-2 text-xs font-semibold uppercase">
              <NuxtLink
                :to="`/${city.slug}`"
                class="inline-flex min-h-[40px] items-center rounded-full bg-prod-base-100 px-4 py-2 text-prod-primary transition hover:opacity-90"
              >
                Fiche {{ city.city }}
              </NuxtLink>
              <a
                v-if="!closure"
                :href="directionsUrl(city.location)"
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex min-h-[40px] items-center rounded-full border border-prod-base-100/35 px-3 py-2 text-prod-primary-content transition hover:bg-prod-base-100 hover:text-prod-primary"
                data-track="maps_clicked"
                data-track-placement="montpellier-alentours"
                :data-track-city="city.city"
              >
                Itinéraire
              </a>
            </div>
          </article>
        </div>
      </div>
    </section>

    <!-- Tableau transparent des temps de trajet réels -->
    <section
      aria-labelledby="temps-trajet"
      class="bg-prod-base-100 px-4 py-14 text-prod-primary md:py-20"
    >
      <div class="mx-auto flex max-w-4xl flex-col items-center gap-8">
        <SiteProdSectionTitle id="temps-trajet">
          Temps de trajet réels en voiture
        </SiteProdSectionTitle>
        <p class="max-w-2xl text-center text-sm leading-relaxed text-prod-primary/90 sm:text-base">
          Estimations réalistes hors gros embouteillages de pointe. Si vous rentrez à Montpellier ou dans une commune voisine, demandez la <strong>cuisson à 80 %</strong> à la commande : 2 à 3 minutes dans votre four préchauffé à 220–250 °C suffisent pour retrouver tout le croustillant.
        </p>

        <div class="w-full overflow-x-auto rounded-lg border border-prod-primary/25 bg-prod-base-200/60">
          <table class="w-full min-w-[540px] border-collapse text-left text-sm">
            <thead>
              <tr class="border-b border-prod-primary/20 bg-prod-base-200 font-cinzel text-xs uppercase text-coconut-200 sm:text-sm">
                <th class="px-4 py-3">
                  Point de départ
                </th>
                <th class="px-4 py-3">
                  Pignan
                </th>
                <th class="px-4 py-3">
                  Villeneuve-lès-Maguelone
                </th>
                <th class="px-4 py-3">
                  Vic-la-Gardiole
                </th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="row in driveTimes"
                :key="row.sector"
                class="border-b border-prod-primary/15 last:border-b-0"
              >
                <th
                  scope="row"
                  class="px-4 py-3 font-medium text-prod-primary"
                >
                  {{ row.sector }}
                </th>
                <td class="whitespace-nowrap px-4 py-3 tabular-nums text-prod-primary/90">
                  {{ row.pignan }}
                </td>
                <td class="whitespace-nowrap px-4 py-3 tabular-nums text-prod-primary/90">
                  {{ row.villeneuve }}
                </td>
                <td class="whitespace-nowrap px-4 py-3 tabular-nums text-prod-primary/90">
                  {{ row.vic }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <nav
          aria-label="Pages liées"
          class="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 pt-2 text-sm text-prod-primary/90"
        >
          <NuxtLink
            to="/la-carte"
            class="underline underline-offset-4 hover:text-coconut-200"
          >
            Voir la carte
          </NuxtLink>
          <span aria-hidden="true">·</span>
          <NuxtLink
            to="/savoir-faire"
            class="underline underline-offset-4 hover:text-coconut-200"
          >
            Notre savoir-faire (cuisson 80 % &amp; pâte maturée)
          </NuxtLink>
          <span aria-hidden="true">·</span>
          <NuxtLink
            to="/faq"
            class="underline underline-offset-4 hover:text-coconut-200"
          >
            Questions fréquentes (FAQ)
          </NuxtLink>
          <span aria-hidden="true">·</span>
          <NuxtLink
            to="/nous-trouver"
            class="underline underline-offset-4 hover:text-coconut-200"
          >
            Planning des 14 prochains jours
          </NuxtLink>
        </nav>
      </div>
    </section>
  </div>
</template>
