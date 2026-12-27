<script setup lang="ts">
definePageMeta({
  i18n: { paths: { fr: '/la-carte', en: '/menu', es: '/carta', it: '/menu' } },
})

const { t, locale } = useI18n()
const { tr, price } = useLocalized()
const { data } = await useSite()
await useJsonLd('menu')

usePageSeo({
  title: () => t('menu.seoTitle'),
  description: () => t('menu.seoDescription'),
  og: 'carte',
})

type Category = 'pizzas' | 'boissons'
const selectedCategory = ref<Category>('pizzas')
const showPizzaDuMoment = ref(true)
const showPizzasRouges = ref(true)
const showPizzasBlanches = ref(true)
const showSpecialPizzas = ref(true)
const showSupplements = ref(true)

const featuredPizzas = computed(() => data.value?.featured.map(f => f.pizza) ?? [])
const rougePizzas = computed(() => data.value?.menu?.sections.find(s => s.section === 'rouges')?.pizzas ?? [])
const blanchePizzas = computed(() => data.value?.menu?.sections.find(s => s.section === 'blanches')?.pizzas ?? [])
const specialePizzas = computed(() => data.value?.menu?.sections.find(s => s.section === 'speciales')?.pizzas ?? [])
const drinks = computed(() => data.value?.drinks ?? [])
const supplements = computed(() => data.value?.supplements ?? [])

const hiddenFiltersCount = computed(() =>
  [
    featuredPizzas.value.length ? showPizzaDuMoment.value : true,
    showPizzasRouges.value,
    showPizzasBlanches.value,
    showSpecialPizzas.value,
    showSupplements.value,
  ].filter(v => !v).length,
)
const allFiltersHidden = computed(() =>
  !showPizzasRouges.value && !showPizzasBlanches.value && !showSpecialPizzas.value && !showSupplements.value
  && (!featuredPizzas.value.length || !showPizzaDuMoment.value),
)

function showAllFilters() {
  showPizzaDuMoment.value = true
  showPizzasRouges.value = true
  showPizzasBlanches.value = true
  showSpecialPizzas.value = true
  showSupplements.value = true
}

// Calage au pixel sous le header fixe (hauteur variable selon breakpoint,
// liens sociaux, police). Classes top-* = repli SSR avant mesure.
const headerOffset = ref<number | null>(null)
let headerObserver: ResizeObserver | null = null

// Le bandeau d'annonce, sous le header, disparaît quand les filtres arrivent à sa place
const BANNER_HEIGHT = 64
const filtersRef = useTemplateRef<HTMLElement>('filtersRef')
const bannerCovered = useState('notice-banner-covered', () => false)
function updateBannerCovered() {
  const top = filtersRef.value?.getBoundingClientRect().top
  bannerCovered.value = top !== undefined && top < (headerOffset.value ?? BANNER_HEIGHT) + BANNER_HEIGHT
}
watch([filtersRef, headerOffset], updateBannerCovered, { flush: 'post' })

onMounted(() => {
  window.addEventListener('scroll', updateBannerCovered, { passive: true })
  const header = document.querySelector<HTMLElement>('body header.fixed')
  if (!header) return
  const update = () => {
    headerOffset.value = Math.round(header.getBoundingClientRect().height)
  }
  update()
  headerObserver = new ResizeObserver(update)
  headerObserver.observe(header)
})
onBeforeUnmount(() => {
  headerObserver?.disconnect()
  window.removeEventListener('scroll', updateBannerCovered)
  bannerCovered.value = false
})
</script>

<template>
  <div class="flex min-h-screen flex-col items-center gap-5 bg-prod-base-100 pb-0 pt-24 font-inter text-coconut-100 md:pt-32">
    <SiteProdSectionTitle as="h1">
      {{ locale === 'fr' ? `La Carte ${data?.menu?.name || 'Automne - Hiver'}` : t('menu.title') }}
    </SiteProdSectionTitle>

    <div class="w-full max-w-2xl px-4">
      <SiteTonightBanner placement="la-carte" />
    </div>

    <div class="flex flex-col items-center justify-center">
      <p class="text-center text-2xs sm:text-xs">
        {{ t('menu.selectCategory') }}
      </p>

      <section
        :aria-label="t('menu.categoriesAria')"
        class="mx-2 mb-10 mt-4 flex flex-wrap items-center justify-center gap-2 xs:gap-4"
      >
        <button
          type="button"
          class="group flex size-20 flex-col items-center justify-center gap-2 rounded-lg border border-prod-primary p-2 text-xs font-semibold uppercase transition-colors xs:h-24 xs:w-32 xs:text-base"
          :class="selectedCategory === 'pizzas' ? 'bg-prod-primary text-prod-primary-content' : 'bg-transparent text-prod-primary hover:bg-prod-base-200'"
          :aria-pressed="selectedCategory === 'pizzas'"
          data-track="menu_category_selected"
          data-track-category="pizzas"
          @click="selectedCategory = 'pizzas'"
        >
          <UIcon
            name="i-lucide-pizza"
            class="size-6 transition-transform duration-200 group-hover:scale-110"
          />
          <span>{{ t('menu.categories.pizzas') }}</span>
        </button>

        <button
          type="button"
          class="group flex size-20 flex-col items-center justify-center gap-2 rounded-lg border border-prod-primary p-2 text-xs font-semibold uppercase transition-colors xs:h-24 xs:w-32 xs:text-base"
          :class="selectedCategory === 'boissons' ? 'bg-prod-primary text-prod-primary-content' : 'bg-transparent text-prod-primary hover:bg-prod-base-200'"
          :aria-pressed="selectedCategory === 'boissons'"
          data-track="menu_category_selected"
          data-track-category="boissons"
          @click="selectedCategory = 'boissons'"
        >
          <UIcon
            name="i-lucide-cup-soda"
            class="size-6 transition-transform duration-200 group-hover:scale-110"
          />
          <span>{{ t('menu.categories.drinks') }}</span>
        </button>
      </section>

      <p class="mb-6 text-center text-base uppercase md:text-lg">
        {{ selectedCategory === 'pizzas' ? t('menu.discoverPizzas') : t('menu.discoverDrinks') }}
      </p>
    </div>

    <nav
      v-if="selectedCategory === 'pizzas'"
      ref="filtersRef"
      :aria-label="t('menu.filtersAria')"
      class="sticky top-[51px] z-30 w-full border-y border-coconut-300/20 bg-prod-base-100/95 shadow-md backdrop-blur-md xs:top-[56px] md:top-[64px]"
      :style="headerOffset !== null ? { top: `${headerOffset}px` } : undefined"
    >
      <h2 class="sr-only text-center font-cinzel text-sm font-semibold uppercase italic text-coconut-200 sm:not-sr-only sm:block sm:pt-2">
        {{ t('menu.filtersHeading') }}
      </h2>
      <div class="mx-auto flex w-full max-w-6xl flex-nowrap items-center gap-2 overflow-x-auto px-4 py-2 [scrollbar-width:none] sm:flex-wrap sm:justify-center">
        <button
          v-if="featuredPizzas.length"
          type="button"
          :aria-pressed="showPizzaDuMoment"
          class="inline-flex min-h-[40px] shrink-0 touch-manipulation select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-semibold transition duration-150 sm:text-sm"
          :class="showPizzaDuMoment ? 'border-coconut-300 bg-coconut-200 text-prod-base-100 shadow-sm hover:bg-coconut-300' : 'border-prod-primary/35 bg-prod-base-200 text-prod-primary/75 line-through opacity-80 hover:text-prod-primary'"
          data-track="menu_filter_toggled"
          data-track-filter="pizza-du-moment"
          @click="showPizzaDuMoment = !showPizzaDuMoment"
        >
          <UIcon
            :name="showPizzaDuMoment ? 'i-lucide-eye' : 'i-lucide-eye-off'"
            class="size-4 shrink-0"
          />
          <span>{{ t('menu.filterButtons.featured') }}</span>
        </button>
        <button
          type="button"
          :aria-pressed="showPizzasRouges"
          class="inline-flex min-h-[40px] shrink-0 touch-manipulation select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-semibold transition duration-150 sm:text-sm"
          :class="showPizzasRouges ? 'border-coconut-300 bg-coconut-200 text-prod-base-100 shadow-sm hover:bg-coconut-300' : 'border-prod-primary/35 bg-prod-base-200 text-prod-primary/75 line-through opacity-80 hover:text-prod-primary'"
          data-track="menu_filter_toggled"
          data-track-filter="base-tomate"
          @click="showPizzasRouges = !showPizzasRouges"
        >
          <UIcon
            :name="showPizzasRouges ? 'i-lucide-eye' : 'i-lucide-eye-off'"
            class="size-4 shrink-0"
          />
          <span>{{ t('menu.filterButtons.rouges') }}</span>
        </button>
        <button
          type="button"
          :aria-pressed="showPizzasBlanches"
          class="inline-flex min-h-[40px] shrink-0 touch-manipulation select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-semibold transition duration-150 sm:text-sm"
          :class="showPizzasBlanches ? 'border-coconut-300 bg-coconut-200 text-prod-base-100 shadow-sm hover:bg-coconut-300' : 'border-prod-primary/35 bg-prod-base-200 text-prod-primary/75 line-through opacity-80 hover:text-prod-primary'"
          data-track="menu_filter_toggled"
          data-track-filter="creme-fraiche"
          @click="showPizzasBlanches = !showPizzasBlanches"
        >
          <UIcon
            :name="showPizzasBlanches ? 'i-lucide-eye' : 'i-lucide-eye-off'"
            class="size-4 shrink-0"
          />
          <span>{{ t('menu.filterButtons.blanches') }}</span>
        </button>
        <button
          type="button"
          :aria-pressed="showSpecialPizzas"
          class="inline-flex min-h-[40px] shrink-0 touch-manipulation select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-semibold transition duration-150 sm:text-sm"
          :class="showSpecialPizzas ? 'border-coconut-300 bg-coconut-200 text-prod-base-100 shadow-sm hover:bg-coconut-300' : 'border-prod-primary/35 bg-prod-base-200 text-prod-primary/75 line-through opacity-80 hover:text-prod-primary'"
          data-track="menu_filter_toggled"
          data-track-filter="speciales"
          @click="showSpecialPizzas = !showSpecialPizzas"
        >
          <UIcon
            :name="showSpecialPizzas ? 'i-lucide-eye' : 'i-lucide-eye-off'"
            class="size-4 shrink-0"
          />
          <span>{{ t('menu.filterButtons.speciales') }}</span>
        </button>
        <button
          type="button"
          :aria-pressed="showSupplements"
          class="inline-flex min-h-[40px] shrink-0 touch-manipulation select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-semibold transition duration-150 sm:text-sm"
          :class="showSupplements ? 'border-coconut-300 bg-coconut-200 text-prod-base-100 shadow-sm hover:bg-coconut-300' : 'border-prod-primary/35 bg-prod-base-200 text-prod-primary/75 line-through opacity-80 hover:text-prod-primary'"
          data-track="menu_filter_toggled"
          data-track-filter="supplements"
          @click="showSupplements = !showSupplements"
        >
          <UIcon
            :name="showSupplements ? 'i-lucide-eye' : 'i-lucide-eye-off'"
            class="size-4 shrink-0"
          />
          <span>{{ t('menu.filterButtons.supplements') }}</span>
        </button>
        <button
          v-if="hiddenFiltersCount > 0"
          type="button"
          class="inline-flex min-h-[40px] shrink-0 touch-manipulation items-center justify-center gap-1 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold text-coconut-200 underline-offset-2 hover:underline sm:text-sm"
          @click="showAllFilters"
        >
          <UIcon
            name="i-lucide-rotate-ccw"
            class="size-4 shrink-0"
          />
          <span>{{ t('menu.filters.all') }}</span>
        </button>
      </div>
    </nav>

    <div class="w-full flex-1 bg-prod-primary px-4 py-10 text-prod-base-100 md:px-8 md:py-12">
      <ul
        v-if="selectedCategory === 'pizzas'"
        class="mx-auto flex w-full max-w-4xl flex-col items-center justify-center gap-8"
      >
        <li
          v-if="allFiltersHidden"
          class="flex flex-col items-center gap-3 py-6 text-center"
        >
          <p class="font-semibold">
            {{ t('menu.filters.empty') }}
          </p>
          <button
            type="button"
            class="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-prod-base-100 px-5 py-2 text-sm font-semibold transition-colors hover:bg-prod-base-100 hover:text-prod-primary"
            @click="showAllFilters"
          >
            <UIcon
              name="i-lucide-rotate-ccw"
              class="size-4"
            />
            {{ t('menu.filters.reset') }}
          </button>
        </li>

        <template v-if="showPizzaDuMoment && featuredPizzas.length">
          <li>
            <MenuBaseTitle
              id="section-pizza-du-moment"
              :title="featuredPizzas.length > 1 ? t('menu.featuredSection.plural') : t('menu.featuredSection.single')"
              icon="i-lucide-star"
            />
          </li>
          <li
            v-for="pdm in featuredPizzas"
            :key="`pdm-${pdm.id}`"
            class="w-full"
          >
            <MenuPizza :pizza="pdm" />
          </li>
        </template>

        <li class="flex flex-col items-center justify-center gap-0.5 text-center">
          <p class="flex items-center justify-center gap-1 font-semibold opacity-75">
            <UIcon
              name="i-lucide-info"
              class="size-4"
            />
            {{ t('menu.allergens') }}
          </p>
          <p class="text-sm opacity-80">
            {{ t('menu.allergensBase') }}
          </p>
          <p class="text-sm opacity-80">
            {{ t('menu.allergensMoreInfo') }}
          </p>
        </li>

        <template v-if="showPizzasRouges && rougePizzas.length">
          <li>
            <MenuBaseTitle
              id="section-base-tomate"
              :title="t('menu.sections.rouges')"
              icon="i-lucide-flame"
            />
          </li>
          <li
            v-for="pizza in rougePizzas"
            :key="pizza.id"
            class="w-full"
          >
            <MenuPizza :pizza="pizza" />
          </li>
        </template>

        <template v-if="showPizzasBlanches && blanchePizzas.length">
          <li>
            <MenuBaseTitle
              id="section-creme-fraiche"
              :title="t('menu.sections.blanches')"
              icon="i-lucide-milk"
            />
          </li>
          <li
            v-for="pizza in blanchePizzas"
            :key="pizza.id"
            class="w-full"
          >
            <MenuPizza :pizza="pizza" />
          </li>
        </template>

        <template v-if="showSpecialPizzas && specialePizzas.length">
          <li>
            <MenuBaseTitle
              id="section-speciales"
              :title="t('menu.sections.speciales')"
              icon="i-lucide-sparkles"
            />
          </li>
          <li
            v-for="pizza in specialePizzas"
            :key="pizza.id"
            class="w-full"
          >
            <MenuPizza :pizza="pizza" />
          </li>
        </template>

        <template v-if="showSupplements && supplements.length">
          <li>
            <MenuBaseTitle
              id="section-supplements"
              :title="t('menu.supplementsTitle')"
              icon="i-lucide-plus-circle"
            />
          </li>
          <li class="w-full space-y-2">
            <header
              v-for="supp in supplements"
              :key="supp.id"
              class="my-2 flex flex-col items-center justify-between gap-1 md:flex-row"
            >
              <h3 class="max-w-[70vw] text-center font-sans text-sm font-normal md:text-left md:text-base">
                {{ tr(supp, 'label') }}
              </h3>
              <span
                aria-hidden="true"
                class="invisible mx-2 flex-grow border border-dashed border-prod-base-100/60 md:visible"
              />
              <span class="whitespace-nowrap font-sans font-semibold tabular-nums">
                {{ price(supp.priceCents) }}
              </span>
            </header>
          </li>
        </template>
      </ul>

      <!-- Boissons toujours présentes dans le DOM SSR (`v-show`) pour l'indexation SEO/GEO -->
      <section
        v-show="selectedCategory === 'boissons'"
        aria-labelledby="section-boissons"
        class="mx-auto flex w-full max-w-4xl flex-col items-center justify-center gap-8"
      >
        <MenuBaseTitle
          id="section-boissons"
          :title="t('menu.drinksTitle')"
          icon="i-lucide-cup-soda"
        />

        <ul class="flex w-full flex-col items-center justify-center gap-6">
          <li
            v-for="drink in drinks"
            :key="drink.id"
            class="w-full py-1"
          >
            <header class="flex items-center justify-between gap-2">
              <h3 class="max-w-[70vw] font-cinzel text-sm font-bold uppercase xs:text-base md:text-lg lg:text-xl">
                {{ tr(drink, 'name') }}{{ drink.volume ? ` (${drink.volume})` : '' }}
              </h3>
              <span
                aria-hidden="true"
                class="mx-2 flex-grow border border-dashed border-prod-base-100/60"
              />
              <span class="whitespace-nowrap font-inter font-semibold tabular-nums">
                {{ price(drink.priceCents) }}
              </span>
            </header>
          </li>
        </ul>

        <p class="mt-2 max-w-2xl rounded-lg border border-prod-base-100/20 bg-prod-base-100/5 px-4 py-3 text-center text-xs leading-relaxed text-prod-primary-content/85 sm:text-sm">
          {{ t('menu.alcoholNotice') }}
        </p>
      </section>
    </div>
  </div>
</template>
