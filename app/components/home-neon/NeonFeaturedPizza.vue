<script setup lang="ts">
import type { Site } from '~/composables/useSite'

const props = defineProps<{
  featured: Site['featured'][number]
  phone: string
  phoneHref: string
}>()

const { t } = useI18n()
const localePath = useLocalePath()
const { tr, price } = useLocalized()

const imageSrc = computed(() => props.featured.pizza.imageUrl || '/images/neon/pizza-et-mache.jpg')
const imageAlt = computed(() => props.featured.pizza.imageAlt || tr(props.featured.pizza, 'name'))

const ovenIngredients = computed(() =>
  props.featured.pizza.avant.map(i => tr(i, 'name')).join(', '),
)

const afterIngredients = computed(() =>
  props.featured.pizza.apres.map(i => tr(i, 'name')).join(', '),
)

const pitchText = computed(() => {
  const value = tr(props.featured, 'pitch')
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null
})
</script>

<template>
  <section class="bg-neon-farine py-14 md:py-22">
    <div class="mx-auto max-w-[1200px] px-5 lg:px-10">
      <div class="grid items-center gap-8 rounded-3xl border border-neon-bordure bg-neon-pierre/60 p-4 sm:p-6 lg:grid-cols-12 lg:gap-12 lg:p-8">
        <!-- Visuel grand format -->
        <div class="relative overflow-hidden rounded-2xl bg-neon-four lg:col-span-7">
          <img
            :src="imageSrc"
            :alt="imageAlt"
            width="1600"
            height="1068"
            loading="lazy"
            decoding="async"
            class="aspect-[3/2] w-full object-cover transition-transform duration-700 hover:scale-[1.02] motion-reduce:transition-none"
          >
          <div class="absolute left-3.5 top-3.5 inline-flex items-center gap-2 rounded-full bg-neon-four/90 px-3.5 py-1.5 text-xs font-semibold text-neon-ambre shadow-md backdrop-blur-sm">
            <UIcon
              name="i-lucide-sparkles"
              class="size-3.5 shrink-0"
            />
            <span>{{ t('neon.featured.badge') }}</span>
          </div>
        </div>

        <!-- Détails & décomposition -->
        <div class="flex flex-col justify-center lg:col-span-5">
          <p class="neon-kicker text-neon-braise">
            {{ tr(featured, 'title') }}
          </p>

          <h2 class="neon-heading mt-2.5 text-[clamp(2rem,5vw,3.35rem)] font-semibold leading-[1.02] tracking-[-0.02em] text-neon-encre">
            {{ tr(featured.pizza, 'name') }}
          </h2>

          <p
            v-if="pitchText"
            class="mt-3 text-[15px] leading-relaxed text-neon-cendre"
          >
            {{ pitchText }}
          </p>

          <!-- Décomposition 3 lignes : Base / Au four / À la sortie du four -->
          <dl class="mt-6 divide-y divide-neon-bordure border-y border-neon-bordure">
            <div class="grid grid-cols-[118px_1fr] gap-3 py-3 text-sm sm:grid-cols-[136px_1fr]">
              <dt class="font-semibold text-neon-cendre">
                {{ t('neon.featured.compoBase') }}
              </dt>
              <dd class="font-medium text-neon-encre">
                {{ tr(featured.pizza, 'baseLabel') }}
              </dd>
            </div>
            <div
              v-if="ovenIngredients"
              class="grid grid-cols-[118px_1fr] gap-3 py-3 text-sm sm:grid-cols-[136px_1fr]"
            >
              <dt class="font-semibold text-neon-cendre">
                {{ t('neon.featured.compoOven') }}
              </dt>
              <dd class="text-neon-encre">
                {{ ovenIngredients }}
              </dd>
            </div>
            <div
              v-if="afterIngredients"
              class="grid grid-cols-[118px_1fr] gap-3 py-3 text-sm sm:grid-cols-[136px_1fr]"
            >
              <dt class="font-semibold text-neon-cendre">
                {{ t('neon.featured.compoAfter') }}
              </dt>
              <dd class="text-neon-encre">
                {{ afterIngredients }}
              </dd>
            </div>
          </dl>

          <!-- Prix + CTA appel direct -->
          <div class="mt-6 flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:gap-5">
            <span class="neon-heading text-[2.35rem] font-semibold leading-none text-neon-encre tabular-nums">
              {{ price(featured.pizza.priceCents) }}
            </span>

            <a
              :href="phoneHref"
              class="neon-btn-braise w-full whitespace-nowrap sm:w-auto"
              data-track="call_clicked"
              data-track-placement="featured"
            >
              <UIcon
                name="i-lucide-phone-call"
                class="size-[18px] shrink-0"
              />
              <span class="tabular-nums">{{ t('neon.featured.callCta', { phone }) }}</span>
            </a>
          </div>

          <div class="mt-4">
            <NuxtLink
              :to="`${localePath('la-carte')}#${featured.pizza.slug}`"
              class="inline-flex items-center gap-1.5 text-sm font-semibold text-neon-cendre underline decoration-neon-bordure underline-offset-4 transition hover:text-neon-encre hover:decoration-neon-encre"
            >
              <span>{{ t('neon.featured.menuLink') }}</span>
              <UIcon
                name="i-lucide-arrow-right"
                class="size-4"
              />
            </NuxtLink>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
