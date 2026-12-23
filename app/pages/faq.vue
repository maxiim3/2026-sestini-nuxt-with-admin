<script setup lang="ts">
import { getCityPages } from '~~/shared/domain/city'
import { faqPageJsonLd, getFaqCategories } from '~~/shared/domain/faq'
import { formatPrice } from '~~/shared/domain/money'

defineI18nRoute({ locales: ['fr'] })

const { data } = await useSite()
const brand = useBrand()
const contact = useContact()
const closure = useClosure()
const site = useSiteConfig()

const priceRange = computed(() => {
  const prices = [
    ...(data.value?.menu?.sections.flatMap(s => s.pizzas.map(p => p.priceCents)) ?? []),
    ...(data.value?.featured.map(f => f.pizza.priceCents) ?? []),
  ]
  if (!prices.length) return undefined
  return `${formatPrice(Math.min(...prices))} à ${formatPrice(Math.max(...prices))}`
})

const faqContext = computed(() => ({
  brandName: brand.value.name,
  phone: contact.value.phone,
  priceRange: priceRange.value,
  hasFeatured: Boolean(data.value?.featured.length),
}))

const categories = computed(() => getFaqCategories(faqContext.value))
const cityPages = computed(() => (data.value ? getCityPages(data.value) : []))

usePageSeo({
  title: () => `FAQ — Questions fréquentes · ${brand.value.name}`,
  description: () => `Toutes les réponses sur ${brand.value.name} près de Montpellier : commande dès 18h, pâte maturée et gluten, taille 31 cm, cuisson 80 %, réchauffage et boissons.`,
  og: 'editorial',
})

useStructuredData('faq', () => faqPageJsonLd(site.url, faqContext.value))
</script>

<template>
  <div class="min-h-screen bg-prod-base-100 pt-24 font-inter text-prod-primary md:pt-32">
    <section class="px-4 pb-12 pt-4 md:pb-16">
      <div class="mx-auto flex max-w-4xl flex-col items-center gap-6 text-center">
        <SiteProdSectionTitle as="h1">
          Questions fréquentes
        </SiteProdSectionTitle>

        <p class="max-w-3xl text-base leading-relaxed text-prod-primary/90 md:text-lg">
          Tout savoir sur le camion {{ brand.name }} près de Montpellier : comment commander dès 18h, notre pâte maturée à froid et la présence de gluten, la taille unique 31 cm, la cuisson à 80 %, le réchauffage au four et la vente de boissons à emporter.
        </p>

        <div class="w-full max-w-2xl">
          <SiteTonightBanner placement="faq" />
        </div>

        <nav
          aria-label="Catégories de la FAQ"
          class="flex flex-wrap justify-center gap-2 pt-2"
        >
          <a
            v-for="cat in categories"
            :key="cat.id"
            :href="`#faq-${cat.id}`"
            class="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-prod-primary/35 bg-prod-base-200/70 px-4 py-2 text-xs font-semibold text-prod-primary transition hover:border-coconut-200 hover:bg-prod-base-200 sm:text-sm"
          >
            <UIcon
              :name="cat.icon"
              aria-hidden="true"
              class="size-4 text-coconut-200"
            />
            <span>{{ cat.title }}</span>
          </a>
        </nav>
      </div>
    </section>

    <section class="bg-prod-primary px-4 py-14 text-prod-primary-content md:py-20">
      <div class="mx-auto flex max-w-4xl flex-col gap-12">
        <div
          v-for="cat in categories"
          :id="`faq-${cat.id}`"
          :key="cat.id"
          class="scroll-mt-28 space-y-5"
        >
          <header class="space-y-1 text-center md:text-left">
            <h2 class="flex items-center justify-center gap-2 font-cinzel text-xl font-semibold uppercase text-prod-primary-content md:justify-start md:text-2xl">
              <UIcon
                :name="cat.icon"
                aria-hidden="true"
                class="size-5 shrink-0 text-prod-secondary"
              />
              <span>{{ cat.title }}</span>
            </h2>
            <p class="text-sm text-prod-primary-content/80">
              {{ cat.subtitle }}
            </p>
          </header>

          <div class="space-y-3">
            <details
              v-for="item in cat.items"
              :id="item.id"
              :key="item.id"
              class="group rounded-lg border border-prod-base-100/20 bg-white/60 transition open:border-prod-base-100/40 open:bg-white/85"
            >
              <summary class="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-left font-cinzel text-sm font-semibold text-prod-primary-content marker:hidden sm:text-base">
                <span>{{ item.question }}</span>
                <UIcon
                  name="i-lucide-chevron-down"
                  aria-hidden="true"
                  class="size-5 shrink-0 text-prod-accent transition-transform duration-200 group-open:rotate-180"
                />
              </summary>
              <div class="border-t border-prod-base-100/15 px-5 py-4 text-sm leading-relaxed text-prod-primary-content/90 sm:text-base">
                {{ item.answer }}
              </div>
            </details>
          </div>
        </div>
      </div>
    </section>

    <section
      aria-labelledby="faq-cta-title"
      class="bg-prod-base-100 px-4 py-14 text-prod-primary md:py-20"
    >
      <div class="mx-auto flex max-w-4xl flex-col items-center gap-7 text-center">
        <SiteProdSectionTitle id="faq-cta-title">
          Une autre question ?
        </SiteProdSectionTitle>
        <p class="max-w-2xl text-sm leading-relaxed text-prod-primary/90 sm:text-base">
          <template v-if="closure">
            Le camion est fermé en ce moment. Parcourez nos pages pratiques.
          </template>
          <template v-else>
            Appelez-nous directement pendant les heures d'ouverture au {{ contact.phone }} ou parcourez nos pages pratiques.
          </template>
        </p>

        <div class="flex w-full flex-col items-center justify-center gap-3 md:w-auto md:flex-row">
          <SiteProdActionButton
            v-if="!closure"
            :href="contact.phoneHref"
            variant="primary"
            icon="i-lucide-phone"
            track="call_clicked"
            placement="faq"
          >
            Appeler
            <br>
            {{ contact.phone }}
          </SiteProdActionButton>

          <SiteProdActionButton
            href="/la-carte"
            variant="secondary"
            icon="i-lucide-utensils"
            placement="faq"
          >
            Voir
            <br>
            la carte
          </SiteProdActionButton>

          <SiteProdActionButton
            href="/nous-trouver"
            variant="secondary"
            icon="i-lucide-map-pin"
            placement="faq"
          >
            Nous
            <br>
            trouver
          </SiteProdActionButton>
        </div>

        <nav
          aria-label="Pages complémentaires"
          class="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 pt-2 text-sm text-prod-primary/90"
        >
          <NuxtLink
            to="/savoir-faire"
            class="underline underline-offset-4 hover:text-coconut-200"
          >
            Notre savoir-faire
          </NuxtLink>
          <span aria-hidden="true">·</span>
          <NuxtLink
            to="/montpellier-et-alentours"
            class="underline underline-offset-4 hover:text-coconut-200"
          >
            Montpellier et alentours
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
    </section>
  </div>
</template>
