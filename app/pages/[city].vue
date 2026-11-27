<script setup lang="ts">
import { getCityPageBySlug } from '~~/shared/domain/city'

defineI18nRoute({ locales: ['fr'] })

const route = useRoute()
const slug = computed(() => String(route.params.city ?? ''))
const { data } = await useSite()
const brand = useBrand()
const contact = useContact()

const page = computed(() => (data.value ? getCityPageBySlug(slug.value, data.value) : undefined))

if (!page.value) {
  throw createError({ statusCode: 404, statusMessage: 'Commune introuvable' })
}

usePageSeo({
  title: () => page.value!.title,
  description: () => page.value!.description,
  og: 'city',
  canonicalPath: () => `/${page.value!.slug}`,
})

await useJsonLd({ type: 'city', slug: slug.value })

const mapsHref = computed(() => directionsUrl(page.value!.location))
</script>

<template>
  <div
    v-if="page"
    class="min-h-screen bg-prod-base-100 pt-24 font-inter text-prod-primary md:pt-32"
  >
    <!-- En-tête : un seul H1 + CTA appel / itinéraire / carte -->
    <section class="px-4 pb-12 pt-4 md:pb-16">
      <div class="mx-auto flex max-w-4xl flex-col items-center gap-8 text-center">
        <h1 class="text-center font-cinzel text-2xl font-semibold uppercase text-prod-primary md:text-4xl">
          {{ brand.name }} à {{ page.city }}
        </h1>
        <p class="mx-4 text-center text-base md:text-lg">
          Camion pizza au feu de bois à emporter. Pâte maison reposée plusieurs jours, produits frais, locaux et de saison.
        </p>

        <div class="flex w-full flex-col items-center justify-center gap-3 md:w-auto md:flex-row">
          <SiteProdActionButton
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
            :href="mapsHref"
            variant="secondary"
            icon="i-lucide-navigation"
            track="directions_clicked"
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

    <!-- Emplacement et horaires -->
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
        <p class="mx-4 text-center text-base md:text-lg">
          Vente à emporter uniquement, à retirer sur place.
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
              L'heure de fin de service varie selon les soirs.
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
            <p class="text-sm">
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
      </div>
    </section>

    <!-- FAQ -->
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
            <dd class="mt-2 text-sm text-prod-primary/90 md:text-base">
              {{ item.answer }}
            </dd>
          </div>
        </dl>

        <div class="flex flex-wrap items-center justify-center gap-4 pt-2 text-sm">
          <NuxtLink
            to="/la-carte"
            class="underline underline-offset-4 hover:text-coconut-300"
          >
            Découvrir la carte complète
          </NuxtLink>
          <span aria-hidden="true">·</span>
          <NuxtLink
            to="/"
            class="underline underline-offset-4 hover:text-coconut-300"
          >
            Retour à l'accueil
          </NuxtLink>
        </div>
      </div>
    </section>
  </div>
</template>
