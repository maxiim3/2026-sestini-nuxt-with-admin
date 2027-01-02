<script lang="ts">
  import { onDestroy, onMount } from 'svelte'
  import type { PizzaCardDto } from '../../lib/site-data'

  interface MenuLabels {
    selectCategory: string
    categoriesAria: string
    pizzas: string
    drinks: string
    discoverPizzas: string
    discoverDrinks: string
    filtersAria: string
    filtersHeading: string
    featuredBtn: string
    rougesBtn: string
    blanchesBtn: string
    specialesBtn: string
    supplementsBtn: string
    featuredSectionTitle: string
    rougesTitle: string
    blanchesTitle: string
    specialesTitle: string
    supplementsTitle: string
    drinksTitle: string
    allergensTitle: string
    allergensBase: string
    allergensMoreInfo: string
    allergensMore: string
    afterBaking: string
    colon: string
    alcoholNotice: string
    all: string
    reset: string
    empty: string
    vegetarian: string
    meat: string
    fish: string
  }

  interface Props {
    featured: PizzaCardDto[]
    rouges: PizzaCardDto[]
    blanches: PizzaCardDto[]
    speciales: PizzaCardDto[]
    supplements: { id: string, label: string, priceLabel: string }[]
    drinks: { id: string, name: string, volume: string | null, priceLabel: string }[]
    labels: MenuLabels
  }

  type DietTag = 'vegetarian' | 'meat' | 'fish'
  let { featured, rouges, blanches, speciales, supplements, drinks, labels }: Props = $props()

  let category = $state<'pizzas' | 'boissons'>('pizzas')
  let hidden = $state<Record<string, boolean>>({})
  let diets = $state<DietTag[]>([])
  let headerOffset = $state<number | null>(null)
  let filtersEl = $state<HTMLElement | null>(null)
  let observer: ResizeObserver | null = null

  const toggleSection = (key: string) => { hidden = { ...hidden, [key]: !hidden[key] } }
  const toggleDiet = (tag: DietTag) => { diets = diets.includes(tag) ? diets.filter(t => t !== tag) : [...diets, tag] }
  const filterItems = (items: PizzaCardDto[], key: string) =>
    hidden[key] ? [] : diets.length ? items.filter(p => diets.some(t => p.tags[t])) : items

  const sections = $derived([
    { key: 'featured', id: 'section-pizza-du-moment', title: labels.featuredSectionTitle, prefix: 'pdm', items: filterItems(featured, 'featured') },
    { key: 'rouges', id: 'section-base-tomate', title: labels.rougesTitle, prefix: '', items: filterItems(rouges, 'rouges') },
    { key: 'blanches', id: 'section-creme-fraiche', title: labels.blanchesTitle, prefix: '', items: filterItems(blanches, 'blanches') },
    { key: 'speciales', id: 'section-speciales', title: labels.specialesTitle, prefix: '', items: filterItems(speciales, 'speciales') },
  ])

  const sectionBtns = $derived([
    ...(featured.length ? [{ key: 'featured', label: labels.featuredBtn }] : []),
    { key: 'rouges', label: labels.rougesBtn },
    { key: 'blanches', label: labels.blanchesBtn },
    { key: 'speciales', label: labels.specialesBtn },
    { key: 'supplements', label: labels.supplementsBtn },
  ])

  const showSupp = $derived(!hidden.supplements && supplements.length > 0 && diets.length === 0)
  const hasFilter = $derived(diets.length > 0 || Object.values(hidden).some(Boolean))
  const empty = $derived(sections.every(s => !s.items.length) && !showSupp)

  function resetAll() {
    hidden = {}
    diets = []
  }

  function syncBanner() {
    const covered = category === 'pizzas' && Boolean(filtersEl) && filtersEl!.getBoundingClientRect().top < (headerOffset ?? 64) + 64
    window.dispatchEvent(new CustomEvent('mich:banner-covered', { detail: covered }))
  }

  const catCls = (active: boolean) =>
    `flex size-20 flex-col items-center justify-center gap-2 rounded-lg border border-prod-primary p-2 text-xs font-semibold uppercase transition-colors xs:h-24 xs:w-32 xs:text-base ${active ? 'bg-prod-primary text-prod-primary-content' : 'text-prod-primary hover:bg-prod-base-200'}`
  const pillCls = (active: boolean) =>
    `inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-semibold transition sm:text-sm ${active ? 'border-coconut-300 bg-coconut-200 text-prod-base-100 hover:bg-coconut-300' : 'border-prod-primary/40 bg-prod-base-200 text-prod-primary/80 line-through'}`
  const dietCls = (active: boolean) =>
    `inline-flex min-h-[36px] shrink-0 items-center whitespace-nowrap rounded-full border px-3 py-1 text-xs font-semibold transition ${active ? 'border-coconut-300 bg-prod-primary text-prod-base-100' : 'border-coconut-300/35 text-coconut-100 hover:bg-prod-base-200'}`

  onMount(() => {
    window.addEventListener('scroll', syncBanner, { passive: true })
    const header = document.getElementById('site-header')
    if (header) {
      const measure = () => {
        headerOffset = Math.round(header.getBoundingClientRect().height)
        syncBanner()
      }
      measure()
      observer = new ResizeObserver(measure)
      observer.observe(header)
    }
    syncBanner()
  })

  onDestroy(() => {
    if (typeof window === 'undefined') return
    observer?.disconnect()
    window.removeEventListener('scroll', syncBanner)
    window.dispatchEvent(new CustomEvent('mich:banner-covered', { detail: false }))
  })
</script>

<div class="flex flex-col items-center justify-center">
  <p class="text-center text-2xs sm:text-xs">{labels.selectCategory}</p>
  <section aria-label={labels.categoriesAria} class="mx-2 mb-10 mt-4 flex flex-wrap justify-center gap-2 xs:gap-4">
    <button type="button" class={catCls(category === 'pizzas')} aria-pressed={category === 'pizzas'} onclick={() => { category = 'pizzas'; syncBanner() }}>
      <span>{labels.pizzas}</span>
    </button>
    <button type="button" class={catCls(category === 'boissons')} aria-pressed={category === 'boissons'} onclick={() => { category = 'boissons'; syncBanner() }}>
      <span>{labels.drinks}</span>
    </button>
  </section>
  <p class="mb-6 text-center text-base uppercase md:text-lg">{category === 'pizzas' ? labels.discoverPizzas : labels.discoverDrinks}</p>
</div>

{#if category === 'pizzas'}
  <nav
    bind:this={filtersEl}
    aria-label={labels.filtersAria}
    class="sticky top-[51px] z-30 w-full border-y border-coconut-300/20 bg-prod-base-100/95 shadow-md backdrop-blur-md xs:top-[56px] md:top-[64px]"
    style={headerOffset !== null ? `top:${headerOffset}px` : undefined}
  >
    <h2 class="sr-only text-center font-cinzel text-sm font-semibold uppercase italic text-coconut-200 sm:not-sr-only sm:block sm:pt-2">{labels.filtersHeading}</h2>
    <div class="mx-auto flex w-full max-w-6xl flex-nowrap items-center gap-2 overflow-x-auto px-4 pt-2 pb-1.5 [scrollbar-width:none] sm:flex-wrap sm:justify-center">
      {#each sectionBtns as btn (btn.key)}
        {@const active = !hidden[btn.key]}
        <button type="button" aria-pressed={active} class={pillCls(active)} onclick={() => toggleSection(btn.key)}>{btn.label}</button>
      {/each}
    </div>
    <div class="mx-auto flex w-full max-w-6xl flex-nowrap items-center gap-2 overflow-x-auto px-4 pb-2.5 [scrollbar-width:none] sm:flex-wrap sm:justify-center">
      {#each [['vegetarian', labels.vegetarian], ['meat', labels.meat], ['fish', labels.fish]] as [tag, label] (tag)}
        {@const active = diets.includes(tag as DietTag)}
        <button type="button" aria-pressed={active} class={dietCls(active)} onclick={() => toggleDiet(tag as DietTag)}>{label}</button>
      {/each}
      {#if hasFilter}
        <button type="button" class="inline-flex min-h-[36px] shrink-0 items-center px-3 py-1 text-xs font-semibold text-coconut-200 hover:underline" onclick={resetAll}>{labels.all}</button>
      {/if}
    </div>
  </nav>
{/if}

<div class="w-full flex-1 bg-prod-primary px-4 py-10 text-prod-base-100 md:px-8 md:py-12">
  {#if category === 'pizzas'}
    <ul class="mx-auto flex w-full max-w-4xl flex-col items-center gap-8">
      {#if empty}
        <li class="flex flex-col items-center gap-3 py-6 text-center">
          <p class="font-semibold">{labels.empty}</p>
          <button type="button" class="min-h-[44px] rounded-full border border-prod-base-100 px-5 py-2 text-sm font-semibold hover:bg-prod-base-100 hover:text-prod-primary" onclick={resetAll}>{labels.reset}</button>
        </li>
      {/if}

      <li class="flex flex-col items-center gap-0.5 text-center">
        <p class="font-semibold text-prod-primary-content/90">{labels.allergensTitle}</p>
        <p class="text-sm text-prod-primary-content/85">{labels.allergensBase}</p>
        <p class="text-sm text-prod-primary-content/85">{labels.allergensMoreInfo}</p>
      </li>

      {#each sections as sec (sec.id)}
        {#if sec.items.length}
          <li>
            <h2 id={sec.id} class="scroll-mt-24 text-center font-cinzel text-lg font-semibold uppercase text-prod-primary-content sm:text-xl">{sec.title}</h2>
          </li>
          {#each sec.items as pizza (pizza.id)}
            <li class="w-full">
              <article id={sec.prefix ? `${sec.prefix}-${pizza.slug}` : pizza.slug} class="menu-card flex scroll-mt-24 flex-col gap-0.5 py-2" aria-labelledby={sec.prefix ? `pizza-${sec.prefix}-${pizza.slug}` : `pizza-${pizza.slug}`}>
                <header class="flex items-center justify-between gap-2">
                  <h3 id={sec.prefix ? `pizza-${sec.prefix}-${pizza.slug}` : `pizza-${pizza.slug}`} class="max-w-[70vw] font-cinzel text-sm font-bold uppercase text-prod-primary-content xs:text-base md:text-lg lg:text-xl">{pizza.name}</h3>
                  <span aria-hidden="true" class="mx-2 flex-grow border border-dashed border-prod-base-100/60"></span>
                  <span class="whitespace-nowrap font-semibold tabular-nums text-prod-primary-content">{pizza.priceLabel}</span>
                </header>
                <p class="text-sm md:text-base">{pizza.cookedIngredients}</p>
                {#if pizza.afterBaking}<p class="text-sm md:text-base"><b>{labels.afterBaking}{labels.colon}</b> {pizza.afterBaking}</p>{/if}
                {#if pizza.extraAllergens}<p class="mt-0.5 text-sm text-prod-primary-content/85"><b>{labels.allergensTitle} {labels.allergensMore}</b> {pizza.extraAllergens}</p>{/if}
              </article>
            </li>
          {/each}
        {/if}
      {/each}

      {#if showSupp}
        <li><h2 id="section-supplements" class="scroll-mt-24 text-center font-cinzel text-lg font-semibold uppercase text-prod-primary-content sm:text-xl">{labels.supplementsTitle}</h2></li>
        <li class="w-full space-y-2">
          {#each supplements as s (s.id)}
            <div class="my-2 flex flex-col items-center justify-between gap-1 md:flex-row">
              <h3 class="max-w-[70vw] text-center text-sm md:text-left md:text-base">{s.label}</h3>
              <span aria-hidden="true" class="invisible mx-2 flex-grow border border-dashed border-prod-base-100/60 md:visible"></span>
              <span class="whitespace-nowrap font-semibold tabular-nums">{s.priceLabel}</span>
            </div>
          {/each}
        </li>
      {/if}
    </ul>
  {/if}

  <section aria-labelledby="section-boissons" class="mx-auto flex w-full max-w-4xl flex-col items-center gap-8" class:hidden={category !== 'boissons'}>
    <h2 id="section-boissons" class="scroll-mt-24 text-center font-cinzel text-lg font-semibold uppercase text-prod-primary-content sm:text-xl">{labels.drinksTitle}</h2>
    <ul class="flex w-full flex-col gap-6">
      {#each drinks as d (d.id)}
        <li class="w-full py-1">
          <div class="flex items-center justify-between gap-2">
            <h3 class="max-w-[70vw] font-cinzel text-sm font-bold uppercase xs:text-base md:text-lg lg:text-xl">{d.name}{d.volume ? ` (${d.volume})` : ''}</h3>
            <span aria-hidden="true" class="mx-2 flex-grow border border-dashed border-prod-base-100/60"></span>
            <span class="whitespace-nowrap font-semibold tabular-nums">{d.priceLabel}</span>
          </div>
        </li>
      {/each}
    </ul>
    <p class="mt-2 max-w-2xl rounded-lg border border-prod-base-100/20 bg-prod-base-100/5 px-4 py-3 text-center text-xs leading-relaxed text-prod-primary-content/90 sm:text-sm">{labels.alcoholNotice}</p>
  </section>
</div>

<style>
  @keyframes menu-card-in {
    from {
      opacity: 0;
      transform: translateY(6px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }

  .menu-card {
    animation: menu-card-in 220ms cubic-bezier(0.22, 1, 0.36, 1) both;
  }

  @media (prefers-reduced-motion: reduce) {
    .menu-card {
      animation: none;
    }
  }
</style>
