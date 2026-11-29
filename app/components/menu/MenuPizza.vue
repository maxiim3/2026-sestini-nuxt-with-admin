<script setup lang="ts">
import { DOUGH_ALLERGENS } from '~~/shared/domain/constants'
import { formatPrice } from '~~/shared/domain/money'
import type { SitePizza } from '~/composables/useSite'

const props = defineProps<{ pizza: SitePizza }>()
const { t } = useI18n()
const { tr } = useLocalized()

const avant = computed(() => props.pizza.avant.map(i => tr(i, 'name')))
const apres = computed(() => props.pizza.apres.map(i => tr(i, 'name')))
const extra = computed(() =>
  props.pizza.allergens
    .filter(a => !DOUGH_ALLERGENS.includes(a))
    .map(a => t(`allergens.${a}`).toLowerCase()),
)
const cookedIngredients = computed(() =>
  [tr(props.pizza, 'baseLabel'), ...avant.value].filter(Boolean).join(', '),
)
</script>

<template>
  <article
    :id="pizza.slug"
    class="prod-fade-up flex scroll-mt-24 flex-col gap-0.5 py-2"
    :aria-labelledby="`pizza-${pizza.slug}`"
  >
    <header class="flex items-center justify-between gap-2">
      <h3
        :id="`pizza-${pizza.slug}`"
        class="max-w-[70vw] font-cinzel text-sm font-bold uppercase text-prod-primary-content xs:text-base md:text-lg lg:text-xl"
      >
        {{ tr(pizza, 'name') }}
      </h3>
      <span
        aria-hidden="true"
        class="mx-2 flex-grow border border-dashed border-prod-base-100/60"
      />
      <span class="whitespace-nowrap font-inter font-semibold tabular-nums text-prod-primary-content">
        {{ formatPrice(pizza.priceCents) }}
      </span>
    </header>

    <p class="font-sans text-sm md:text-base">
      {{ cookedIngredients }}
    </p>
    <p
      v-if="apres.length"
      class="font-sans text-sm md:text-base"
    >
      <strong>{{ t('menu.afterBaking') }}{{ t('menu.colon') }}</strong> {{ apres.join(', ') }}
    </p>
    <p
      v-if="extra.length"
      class="mt-0.5 flex items-start justify-start gap-1.5 font-sans text-sm text-prod-primary-content/85"
    >
      <UIcon
        name="i-lucide-info"
        aria-hidden="true"
        class="mt-0.5 size-4 shrink-0 opacity-80"
      />
      <span><strong class="opacity-80">{{ t('menu.allergens') }} {{ t('menu.allergensMore') }}</strong> {{ extra.join(', ') }}</span>
    </p>
  </article>
</template>
