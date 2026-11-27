<script setup lang="ts">
import type { Site, SitePizza } from '~/composables/useSite'

type QuickFilter = 'all' | 'tomate' | 'creme' | 'vegetarian'

const props = defineProps<{
  menu: Site['menu']
}>()

const { t } = useI18n()
const localePath = useLocalePath()
const { tr, price } = useLocalized()

const activeFilter = ref<QuickFilter>('all')
const tabEls = ref<(HTMLButtonElement | null)[]>([])

function selectFilterByOffset(currentIndex: number, offset: number) {
  const list = tabs.value
  if (!list.length) return
  const nextIndex = (currentIndex + offset + list.length) % list.length
  const nextTab = list[nextIndex]
  if (!nextTab) return
  activeFilter.value = nextTab.key
  nextTick(() => {
    tabEls.value[nextIndex]?.focus()
  })
}

const allPizzas = computed(() =>
  (props.menu?.sections ?? []).flatMap(s => s.pizzas),
)

/** Pour l'onglet « Toutes », on alterne entre les sections afin de montrer la variété de la carte */
const interleavedPizzas = computed(() => {
  const sections = props.menu?.sections ?? []
  const result: SitePizza[] = []
  const maxLen = Math.max(0, ...sections.map(s => s.pizzas.length))
  for (let i = 0; i < maxLen; i++) {
    for (const sec of sections) {
      const p = sec.pizzas[i]
      if (p) result.push(p)
    }
  }
  return result
})

const totalCount = computed(() => allPizzas.value.length)

const tabs = computed<{ key: QuickFilter, label: string, count: number }[]>(() => [
  { key: 'all', label: t('neon.quickMenu.tabs.all'), count: allPizzas.value.length },
  { key: 'tomate', label: t('neon.quickMenu.tabs.tomate'), count: allPizzas.value.filter(p => p.baseKind === 'tomate').length },
  { key: 'creme', label: t('neon.quickMenu.tabs.creme'), count: allPizzas.value.filter(p => p.baseKind === 'creme').length },
  { key: 'vegetarian', label: t('neon.quickMenu.tabs.vegetarian'), count: allPizzas.value.filter(p => p.tags.vegetarian).length },
])

const visiblePizzas = computed(() => {
  const source = activeFilter.value === 'all' ? interleavedPizzas.value : allPizzas.value
  const filtered = source.filter((p) => {
    if (activeFilter.value === 'tomate') return p.baseKind === 'tomate'
    if (activeFilter.value === 'creme') return p.baseKind === 'creme'
    if (activeFilter.value === 'vegetarian') return p.tags.vegetarian
    return true
  })
  return filtered.slice(0, 6)
})

const FALLBACK_IMAGES = [
  '/images/neon/pizza-chorizo-oignons-sur-planche.jpg',
  '/images/neon/pizza-et-mache.jpg',
  '/images/neon/pizza-jambon-champ.jpg',
  '/images/neon/pizza-et-potiron.jpg',
] as const

const BASE_OFFSET: Record<SitePizza['baseKind'], number> = {
  tomate: 0,
  creme: 1,
  speciale: 3,
  sans: 2,
}

/** Attribution d'un visuel appétissant sans répéter la même photo sur deux cartes voisines */
const cards = computed(() => {
  let previousFallback = ''
  return visiblePizzas.value.map((pizza, index) => {
    let image = pizza.imageUrl
    if (!image) {
      let slot = (BASE_OFFSET[pizza.baseKind] + index) % FALLBACK_IMAGES.length
      if (FALLBACK_IMAGES[slot] === previousFallback) {
        slot = (slot + 1) % FALLBACK_IMAGES.length
      }
      image = FALLBACK_IMAGES[slot]!
      previousFallback = image
    }
    const ingredients = [...pizza.avant, ...pizza.apres].map(i => tr(i, 'name')).join(', ')
    return {
      pizza,
      image,
      ingredients,
    }
  })
})
</script>

<template>
  <section class="border-y border-neon-bordure bg-neon-pierre py-16 md:py-24">
    <div class="mx-auto max-w-[1200px] px-5 lg:px-10">
      <!-- En-tête + lien carte complète -->
      <div class="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div class="max-w-[580px]">
          <p class="neon-kicker text-neon-braise">
            {{ t('neon.quickMenu.kicker') }}
          </p>
          <h2 class="neon-heading mt-2 text-[clamp(2rem,5vw,3.25rem)] font-semibold leading-[1.03] tracking-[-0.02em] text-neon-encre">
            {{ t('neon.quickMenu.title') }}
          </h2>
          <p class="mt-2.5 text-[15px] leading-relaxed text-neon-cendre">
            {{ menu ? `${tr(menu, 'name')} · ` : '' }}{{ t('neon.quickMenu.subtitle') }}
          </p>
        </div>

        <NuxtLink
          :to="localePath('la-carte')"
          class="inline-flex items-center gap-2 self-start rounded-full border border-neon-encre/20 bg-neon-farine px-4 py-2.5 text-sm font-semibold text-neon-encre transition hover:border-neon-encre hover:bg-white md:self-end"
        >
          <span>{{ t('menu.count', { n: totalCount }, totalCount) }}</span>
          <UIcon
            name="i-lucide-arrow-right"
            class="size-4"
          />
        </NuxtLink>
      </div>

      <!-- Onglets filtres 1 tap -->
      <div
        role="tablist"
        :aria-label="t('menu.filters.title')"
        class="mt-7 flex flex-wrap gap-2"
      >
        <button
          v-for="(tab, index) in tabs"
          :id="`neon-quick-menu-tab-${tab.key}`"
          :key="tab.key"
          :ref="(el) => { tabEls[index] = el as HTMLButtonElement | null }"
          type="button"
          role="tab"
          :aria-selected="activeFilter === tab.key"
          :aria-controls="`neon-quick-menu-panel-${tab.key}`"
          :tabindex="activeFilter === tab.key ? 0 : -1"
          data-track="menu_filter_toggled"
          :data-track-filter="tab.key"
          class="inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neon-braise"
          :class="activeFilter === tab.key
            ? 'border-neon-four bg-neon-four text-neon-farine shadow-sm'
            : 'border-neon-bordure bg-neon-farine text-neon-encre hover:border-neon-cendre/50'"
          @click="activeFilter = tab.key"
          @keydown.left.prevent="selectFilterByOffset(index, -1)"
          @keydown.right.prevent="selectFilterByOffset(index, 1)"
        >
          <span>{{ tab.label }}</span>
          <span
            class="rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums"
            :class="activeFilter === tab.key ? 'bg-neon-creme-dark/15 text-neon-ambre' : 'bg-neon-pierre text-neon-cendre'"
          >
            {{ tab.count }}
          </span>
        </button>
      </div>

      <div
        :id="`neon-quick-menu-panel-${activeFilter}`"
        role="tabpanel"
        :aria-labelledby="`neon-quick-menu-tab-${activeFilter}`"
      >
        <!-- Grille de 4 à 6 cartes photo -->
        <div
          v-if="cards.length"
          class="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
        >
          <NuxtLink
            v-for="card in cards"
            :key="card.pizza.id"
            :to="`${localePath('la-carte')}#${card.pizza.slug}`"
            class="group flex flex-col overflow-hidden rounded-2xl border border-neon-bordure bg-neon-farine transition hover:-translate-y-0.5 hover:border-neon-cendre/45 hover:shadow-[0_18px_36px_-24px_rgb(20_17_15/.35)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neon-braise motion-reduce:hover:translate-y-0"
          >
            <div class="relative overflow-hidden bg-neon-four">
              <img
                :src="card.image"
                :alt="card.pizza.imageAlt || tr(card.pizza, 'name')"
                width="1600"
                height="1068"
                loading="lazy"
                decoding="async"
                class="aspect-[3/2] w-full object-cover transition-transform duration-500 group-hover:scale-[1.04] motion-reduce:transition-none"
              >
              <div class="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-neon-four/55 to-transparent" />
              <span class="absolute bottom-2.5 left-3 rounded-full bg-neon-four/85 px-2.5 py-0.5 text-[11px] font-semibold text-neon-creme-dark backdrop-blur-sm">
                {{ tr(card.pizza, 'baseLabel') }}
              </span>
              <span
                v-if="card.pizza.tags.vegetarian"
                class="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-neon-basilic px-2.5 py-1 text-[11px] font-semibold text-neon-farine shadow-sm"
              >
                <UIcon
                  name="i-lucide-leaf"
                  class="size-3"
                />
                <span>{{ t('neon.quickMenu.vegetarianBadge') }}</span>
              </span>
            </div>

            <div class="flex flex-1 flex-col p-4.5 sm:p-5">
              <div class="flex items-baseline justify-between gap-3">
                <h3 class="neon-heading text-[22px] font-semibold leading-tight text-neon-encre transition-colors group-hover:text-neon-braise">
                  {{ tr(card.pizza, 'name') }}
                </h3>
                <span class="shrink-0 text-base font-bold text-neon-encre tabular-nums">
                  {{ price(card.pizza.priceCents) }}
                </span>
              </div>

              <p
                v-if="card.ingredients"
                class="mt-2 line-clamp-2 text-[13.5px] leading-relaxed text-neon-cendre"
              >
                {{ card.ingredients }}
              </p>
            </div>
          </NuxtLink>
        </div>

        <!-- État vide -->
        <div
          v-else
          class="mt-8 rounded-2xl border border-neon-bordure bg-neon-farine p-8 text-center"
        >
          <p class="text-sm text-neon-cendre">
            {{ t('neon.quickMenu.empty') }}
          </p>
          <button
            type="button"
            class="mt-4 inline-flex items-center gap-2 rounded-full border border-neon-encre/20 bg-neon-pierre px-4 py-2 text-sm font-semibold text-neon-encre transition hover:border-neon-encre"
            @click="activeFilter = 'all'"
          >
            {{ t('neon.quickMenu.reset') }}
          </button>
        </div>
      </div>

      <!-- Lien vers toute la carte -->
      <div class="mt-9 flex justify-center">
        <NuxtLink
          :to="localePath('la-carte')"
          class="inline-flex items-center gap-2.5 rounded-full bg-neon-four px-6 py-3.5 text-sm font-semibold text-neon-farine transition hover:bg-neon-four-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neon-braise"
        >
          <span>{{ t('neon.quickMenu.seeFullMenu') }}</span>
          <span class="rounded-full bg-neon-creme-dark/15 px-2 py-0.5 text-xs text-neon-ambre tabular-nums">
            {{ t('menu.count', { n: totalCount }, totalCount) }}
          </span>
          <UIcon
            name="i-lucide-arrow-right"
            class="size-4"
          />
        </NuxtLink>
      </div>
    </div>
  </section>
</template>
