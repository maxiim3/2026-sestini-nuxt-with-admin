<script setup lang="ts">
import { getCityPageBySlug, getCityPages } from '~~/shared/domain/city'

definePageMeta({ i18n: { locales: ['fr'] } })

const route = useRoute()
const slug = computed(() => String(route.params.city ?? ''))
const { data } = await useSite()
const { brand, contact } = useSiteSettings()
const closure = useClosure()

const page = computed(() => (data.value ? getCityPageBySlug(slug.value, data.value) : undefined))

if (!page.value) {
  // Données indisponibles : surtout pas une 404, que le CDN et les robots retiendraient
  throw createError(data.value
    ? { statusCode: 404, statusMessage: 'Commune introuvable' }
    : { statusCode: 503, statusMessage: 'Site momentanément indisponible' })
}

usePageSeo({
  title: () => page.value!.title,
  description: () => page.value!.description,
  og: 'city',
})

await useJsonLd({ type: 'city', slug: slug.value })

const mapsHref = computed(() => directionsUrl(page.value!.location))
const otherCities = computed(() =>
  data.value ? getCityPages(data.value).filter(c => c.slug !== page.value?.slug) : [],
)
</script>

<template>
  <div
    v-if="page"
    class="min-h-screen bg-prod-base-100 pt-24 font-inter text-prod-primary md:pt-32"
  >
    <!-- En-tête : un seul H1 + intro différenciée par commune + CTA -->
    <section class="px-4 pb-12 pt-4 md:pb-16">
      <div class="mx-auto flex max-w-4xl flex-col items-center gap-7 text-center">
        <h1 class="text-center font-cinzel text-2xl font-semibold uppercase text-prod-primary md:text-4xl">
          {{ brand.name }} à {{ page.city }}
        </h1>
        <p class="mx-4 max-w-3xl text-center text-base leading-relaxed text-prod-primary/90 md:text-lg">
          {{ page.local.intro }}
        </p>

        <div class="w-full max-w-2xl">
          <SiteTonightBanner :placement="`ville-${page.slug}`" />
        </div>

        <div class="flex w-full flex-col items-center justify-center gap-3 md:w-auto md:flex-row">
          <SiteProdActionButton
            v-if="!closure"
            :href="contact.phoneHref"
            variant="primary"
            icon="i-lucide-phone"
            track="call_clicked"
            placement="page-ville"
          >
            Appeler
            <br>
            {{ contact.phone }}
          </SiteProdActionButton>

          <SiteProdActionButton
            v-if="!closure"
            :href="mapsHref"
            variant="secondary"
            icon="i-lucide-navigation"
            track="maps_clicked"
            placement="page-ville"
            :city="page.city"
            external
          >
            Itinéraire
            <br>
            Google Maps
          </SiteProdActionButton>

          <SiteProdActionButton
            href="/la-carte"
            variant="secondary"
            icon="i-lucide-utensils"
            placement="page-ville"
          >
            Voir
            <br>
            la carte
          </SiteProdActionButton>
        </div>
      </div>
    </section>

    <!-- Emplacement, horaires et repères locaux -->
    <section
      aria-labelledby="infos-emplacement"
      class="bg-prod-primary px-4 py-16 text-prod-primary-content md:py-24"
    >
      <div class="mx-auto flex max-w-4xl flex-col items-center gap-8 text-center">
        <SiteProdSectionTitle
          id="infos-emplacement"
          light
        >
          Où et quand nous trouver à {{ page.city }}
        </SiteProdSectionTitle>
        <p class="mx-4 max-w-3xl text-center text-base leading-relaxed md:text-lg">
          {{ page.local.accessNote }}
        </p>

        <div class="grid w-full gap-6 md:grid-cols-2">
          <div class="flex flex-col items-center justify-center gap-3 rounded-lg border border-prod-base-100/20 bg-prod-base-100/5 p-6 text-center">
            <h3 class="font-cinzel text-lg font-semibold uppercase">
              Jours et horaires
            </h3>
            <ul
              v-if="page.days.length"
              class="space-y-1 text-base md:text-lg"
            >
              <li
                v-for="d in page.days"
                :key="d.dayName"
              >
                <span class="font-semibold capitalize">{{ d.dayName }}</span> :
                <span class="font-semibold text-prod-accent">Dès {{ d.openingLabel }}</span>
              </li>
            </ul>
            <p
              v-else
              class="text-sm text-prod-primary-content/80"
            >
              Consultez la page Nous trouver pour connaître les prochains jours d'ouverture.
            </p>
            <p class="text-sm text-prod-primary-content/80">
              Vente à emporter uniquement. L'heure de fin de service varie selon l'affluence.
            </p>
          </div>

          <div class="flex flex-col items-center justify-center gap-3 rounded-lg border border-prod-base-100/20 bg-prod-base-100/5 p-6 text-center">
            <h3 class="font-cinzel text-lg font-semibold uppercase">
              Adresse
            </h3>
            <address class="text-base uppercase not-italic md:text-lg">
              <p
                v-if="page.location.name"
                class="font-semibold"
              >
                {{ page.location.name }}
              </p>
              <p>{{ page.location.address }}</p>
              <p>{{ page.location.zip }} {{ page.city }}</p>
            </address>
            <p
              v-if="!closure"
              class="text-sm"
            >
              Commande par téléphone :
              <a
                :href="contact.phoneHref"
                :aria-label="`Appeler ${brand.name} au ${contact.phone}`"
                class="font-semibold tabular-nums underline underline-offset-4"
                data-track="call_clicked"
                data-track-source="page-ville"
              >
                {{ contact.phone }}
              </a>
            </p>
          </div>
        </div>

        <!-- Accès depuis Montpellier et communes limitrophes -->
        <div class="w-full rounded-lg border border-prod-base-100/20 bg-prod-base-100/5 p-6 text-left">
          <h3 class="text-center font-cinzel text-lg font-semibold uppercase">
            Accès depuis Montpellier et les communes voisines
          </h3>
          <p class="mt-2 text-center text-sm font-medium text-prod-accent md:text-base">
            {{ page.local.montpellierDriveTime }}
          </p>
          <p class="mt-3 text-sm leading-relaxed text-prod-primary-content/90 md:text-base">
            {{ page.local.localHighlight }}
          </p>
          <ul class="mt-4 flex flex-wrap justify-center gap-2 text-xs font-medium md:text-sm">
            <li
              v-for="commune in page.local.nearbyCommunes"
              :key="commune"
              class="rounded-full border border-prod-base-100/25 bg-prod-primary px-3 py-1 text-prod-primary-content"
            >
              {{ commune }}
            </li>
          </ul>
        </div>
      </div>
    </section>

    <!-- FAQ locale -->
    <section
      aria-labelledby="faq-emplacement"
      class="bg-prod-base-100 px-4 py-16 text-prod-primary md:py-24"
    >
      <div class="mx-auto flex max-w-4xl flex-col items-center gap-8 text-center">
        <SiteProdSectionTitle id="faq-emplacement">
          Questions fréquentes — {{ page.city }}
        </SiteProdSectionTitle>

        <dl class="grid w-full gap-4 text-left">
          <div
            v-for="item in page.faq"
            :key="item.question"
            class="rounded-lg border border-prod-primary/25 bg-prod-base-200/70 p-5"
          >
            <dt class="font-cinzel text-base font-semibold text-coconut-200 md:text-lg">
              {{ item.question }}
            </dt>
            <dd class="mt-2 text-sm leading-relaxed text-prod-primary/90 md:text-base">
              {{ item.answer }}
            </dd>
          </div>
        </dl>

        <!-- Maillage vers les autres communes et pages GEO -->
        <section
          v-if="otherCities.length"
          aria-labelledby="autres-soirs"
          class="mt-4 w-full rounded-lg border border-prod-primary/20 bg-prod-base-200/50 p-6"
        >
          <h2
            id="autres-soirs"
            class="font-cinzel text-lg font-semibold uppercase text-coconut-200"
          >
            Les autres soirs de la semaine
          </h2>
          <p class="mt-2 text-sm text-prod-primary/85">
            Le camion {{ brand.name }} se déplace aussi dans deux autres communes autour de Montpellier :
          </p>
          <ul class="mt-4 grid gap-3 sm:grid-cols-2">
            <li
              v-for="other in otherCities"
              :key="other.slug"
              class="rounded-md border border-prod-primary/20 bg-prod-base-100/70 p-4 text-left"
            >
              <h3 class="font-cinzel text-base font-semibold text-prod-primary">
                <NuxtLink
                  :to="`/${other.slug}`"
                  class="underline-offset-4 hover:text-coconut-200 hover:underline"
                >
                  Pizza au feu de bois à {{ other.city }}
                </NuxtLink>
              </h3>
              <p class="mt-1 text-xs text-prod-primary/85 sm:text-sm">
                {{ other.days.map(d => d.dayName).join(' et ') }} dès {{ other.days[0]?.openingLabel ?? '18h' }} — {{ other.location.name }}
              </p>
            </li>
          </ul>
        </section>

        <nav
          aria-label="Liens utiles"
          class="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 pt-2 text-sm"
        >
          <NuxtLink
            to="/montpellier-et-alentours"
            class="underline underline-offset-4 hover:text-coconut-200"
          >
            Montpellier et alentours
          </NuxtLink>
          <span aria-hidden="true">·</span>
          <NuxtLink
            to="/la-carte"
            class="underline underline-offset-4 hover:text-coconut-200"
          >
            Découvrir la carte complète
          </NuxtLink>
          <span aria-hidden="true">·</span>
          <NuxtLink
            to="/savoir-faire"
            class="underline underline-offset-4 hover:text-coconut-200"
          >
            Notre savoir-faire
          </NuxtLink>
          <span aria-hidden="true">·</span>
          <NuxtLink
            to="/faq"
            class="underline underline-offset-4 hover:text-coconut-200"
          >
            FAQ complète
          </NuxtLink>
          <span aria-hidden="true">·</span>
          <NuxtLink
            to="/nous-trouver"
            class="underline underline-offset-4 hover:text-coconut-200"
          >
            Planning détaillé
          </NuxtLink>
        </nav>
      </div>
    </section>
  </div>
</template>
