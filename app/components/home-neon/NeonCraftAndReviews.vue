<script setup lang="ts">
const { t } = useI18n()

const googleReviewsUrl = 'https://www.google.com/maps/search/?api=1&query=Sestini+Pizza+Pignan'

const pillars = computed(() => [
  {
    icon: 'i-lucide-clock-3',
    title: t('neon.craft.pillars.doughTitle'),
    text: t('neon.craft.pillars.doughText'),
  },
  {
    icon: 'i-lucide-flame',
    title: t('neon.craft.pillars.fireTitle'),
    text: t('neon.craft.pillars.fireText'),
  },
  {
    icon: 'i-lucide-sprout',
    title: t('neon.craft.pillars.sourcingTitle'),
    text: t('neon.craft.pillars.sourcingText'),
  },
])

const reviews = computed(() => [
  {
    quote: t('neon.craft.reviews.r1Quote'),
    author: t('neon.craft.reviews.r1Author'),
    place: t('neon.craft.reviews.r1Place'),
  },
  {
    quote: t('neon.craft.reviews.r2Quote'),
    author: t('neon.craft.reviews.r2Author'),
    place: t('neon.craft.reviews.r2Place'),
  },
  {
    quote: t('neon.craft.reviews.r3Quote'),
    author: t('neon.craft.reviews.r3Author'),
    place: t('neon.craft.reviews.r3Place'),
  },
])
</script>

<template>
  <section class="bg-neon-farine pb-16 pt-4 md:pb-24 md:pt-6">
    <div class="mx-auto max-w-[1200px] px-5 lg:px-10">
      <div class="max-w-[580px]">
        <p class="neon-kicker text-neon-braise">
          {{ t('neon.craft.kicker') }}
        </p>
        <h2 class="neon-heading mt-2 text-[clamp(2rem,5vw,3.25rem)] font-semibold leading-[1.03] tracking-[-0.02em] text-neon-encre">
          {{ t('neon.craft.title') }}
        </h2>
      </div>

      <!-- Grille Bento : Photo comptoir + 3 engagements -->
      <div class="mt-8 grid gap-4 lg:grid-cols-12">
        <!-- Photo Jérémy au comptoir -->
        <figure class="relative overflow-hidden rounded-2xl border border-neon-bordure bg-neon-four lg:col-span-5 lg:row-span-3">
          <img
            src="/images/neon/jeremy-comptoir-coupe-pizza.jpg"
            alt=""
            width="1600"
            height="1349"
            loading="lazy"
            decoding="async"
            class="h-72 w-full object-cover object-[50%_18%] sm:h-88 lg:h-full"
          >
          <figcaption class="absolute inset-x-0 bottom-0 bg-[linear-gradient(0deg,rgb(20_17_15/.92)_0%,rgb(20_17_15/.55)_65%,transparent_100%)] p-5 pt-14 text-sm leading-snug text-neon-creme-dark">
            {{ t('neon.craft.photoCaption') }}
          </figcaption>
        </figure>

        <!-- 3 engagements concrets -->
        <div
          v-for="pillar in pillars"
          :key="pillar.title"
          class="neon-surface flex items-start gap-4 rounded-2xl p-5 lg:col-span-7"
        >
          <div class="grid size-11 shrink-0 place-items-center rounded-xl bg-neon-farine text-neon-braise shadow-xs">
            <UIcon
              :name="pillar.icon"
              class="size-5"
            />
          </div>
          <div>
            <h3 class="neon-heading text-xl font-semibold text-neon-encre">
              {{ pillar.title }}
            </h3>
            <p class="mt-1 text-[14.5px] leading-relaxed text-neon-cendre">
              {{ pillar.text }}
            </p>
          </div>
        </div>
      </div>

      <!-- Bandeau note globale + 3 avis 5★ -->
      <div class="mt-6 rounded-3xl border border-neon-bordure bg-neon-pierre/70 p-5 sm:p-7">
        <div class="flex flex-col gap-3 border-b border-neon-bordure pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div class="flex items-center gap-4">
            <div class="flex items-baseline gap-1">
              <span class="neon-heading text-4xl font-semibold leading-none text-neon-encre tabular-nums">
                {{ t('neon.craft.ratingScore') }}
              </span>
              <span class="text-sm font-semibold text-neon-cendre">
                {{ t('neon.craft.ratingScale') }}
              </span>
            </div>
            <div>
              <div
                class="flex items-center gap-0.5 text-neon-ambre"
                :aria-label="`${t('neon.craft.ratingScore')} ${t('neon.craft.ratingScale')}`"
              >
                <UIcon
                  v-for="star in 5"
                  :key="star"
                  name="i-lucide-star"
                  mode="svg"
                  class="size-4 fill-current [&_path]:fill-current [&_svg]:fill-current"
                />
              </div>
              <p class="mt-0.5 text-xs font-semibold uppercase tracking-wider text-neon-cendre">
                {{ t('neon.craft.ratingLabel') }}
              </p>
            </div>
          </div>

          <a
            :href="googleReviewsUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex items-center gap-1.5 self-start text-sm font-semibold text-neon-encre underline decoration-neon-bordure underline-offset-4 transition hover:text-neon-braise hover:decoration-neon-braise sm:self-center"
          >
            <span>{{ t('neon.craft.googleLink') }}</span>
            <UIcon
              name="i-lucide-external-link"
              class="size-3.5"
            />
          </a>
        </div>

        <div class="mt-5 grid gap-4 md:grid-cols-3">
          <blockquote
            v-for="review in reviews"
            :key="review.author"
            class="flex flex-col justify-between rounded-2xl border border-neon-bordure bg-neon-farine p-5"
          >
            <div>
              <div
                class="flex items-center gap-0.5 text-neon-ambre"
                aria-hidden="true"
              >
                <UIcon
                  v-for="star in 5"
                  :key="star"
                  name="i-lucide-star"
                  mode="svg"
                  class="size-3.5 fill-current [&_path]:fill-current [&_svg]:fill-current"
                />
              </div>
              <p class="mt-3 text-[14.5px] leading-relaxed text-neon-encre">
                « {{ review.quote }} »
              </p>
            </div>
            <footer class="mt-4 flex items-center justify-between border-t border-neon-bordure/70 pt-3 text-xs">
              <span class="font-semibold text-neon-encre">{{ review.author }}</span>
              <span class="text-neon-cendre">{{ review.place }}</span>
            </footer>
          </blockquote>
        </div>
      </div>
    </div>
  </section>
</template>
