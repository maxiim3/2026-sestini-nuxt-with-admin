<script setup lang="ts">
import type { GoogleReview, GoogleReviews } from '~~/shared/types/reviews'
import { GOOGLE_REVIEW_URL } from '~~/shared/domain/constants'

const { t, locale } = useI18n()
const { ago } = useLocalized()
const { features } = useSiteSettings()
const { data } = await useFetch<GoogleReviews>('/api/public/reviews', {
  key: 'reviews',
  ...publicFetchOptions(),
})

const reviews = computed(() => (features.value.reviews ? (data.value?.reviews ?? []) : []))

/** Google rédige l'ancienneté en français ; les autres langues la calculent */
function age(review: GoogleReview) {
  return locale.value === 'fr' || !review.time ? review.relative_time_description : ago(review.time * 1000)
}
</script>

<template>
  <section
    v-if="reviews.length"
    aria-labelledby="avis-title"
    class="overflow-hidden bg-prod-primary py-12 font-inter text-prod-primary-content shadow-inner shadow-prod-base-300/60"
  >
    <div class="mx-auto mb-6 max-w-4xl px-4">
      <SiteProdSectionTitle
        id="avis-title"
        light
      >
        {{ t('home.reviews.title') }}
      </SiteProdSectionTitle>
    </div>

    <div class="flex snap-x snap-mandatory items-center justify-start gap-8 overflow-x-auto px-6 pb-4 xs:gap-12 xs:px-12">
      <article
        v-for="review in reviews"
        :key="review.author_name"
        class="mx-auto flex shrink-0 grow-0 basis-[88vw] snap-center flex-col justify-between gap-4 rounded-md border border-prod-base-300/70 bg-white/50 px-4 py-6 shadow-lg shadow-prod-base-300/40 xs:h-80 xs:basis-[32rem] xs:px-6 xs:py-7"
      >
        <header class="flex w-full flex-col items-center justify-between gap-3 xs:flex-row xs:gap-6">
          <div class="flex flex-col items-center gap-3 xs:flex-row">
            <img
              v-if="review.profile_photo_url"
              :src="review.profile_photo_url"
              alt=""
              width="64"
              height="64"
              loading="lazy"
              class="size-16 rounded-full object-cover"
            >
            <div
              v-else
              aria-hidden="true"
              class="grid size-16 place-items-center rounded-full bg-prod-base-300/20 font-cinzel text-lg font-bold text-prod-base-100"
            >
              {{ review.author_name.charAt(0).toUpperCase() }}
            </div>

            <div class="text-center xs:text-left">
              <p class="text-lg font-bold text-woodsmoke-950 xs:text-xl">
                {{ review.author_name }}
              </p>
              <p class="text-sm font-light text-gray-600 xs:text-base">
                {{ age(review) }}
              </p>
            </div>
          </div>

          <span
            class="flex items-center gap-1"
            :aria-label="t('home.reviews.rating', { rating: review.rating })"
          >
            <svg
              v-for="i in 5"
              :key="i"
              viewBox="0 0 24 24"
              aria-hidden="true"
              class="size-5"
              :class="i <= review.rating ? 'text-coconut-400' : 'text-woodsmoke-300'"
              :fill="i <= review.rating ? 'currentColor' : 'none'"
              :stroke="i <= review.rating ? 'none' : 'currentColor'"
              :stroke-width="i <= review.rating ? undefined : '1.8'"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z" />
            </svg>
          </span>
        </header>

        <div class="flex flex-1 flex-col justify-between gap-3 text-sm xs:text-base">
          <p class="line-clamp-4 leading-relaxed text-prod-primary-content/90">
            {{ review.text }}
          </p>
          <div>
            <a
              :href="review.author_url"
              target="_blank"
              rel="noopener noreferrer"
              class="inline-flex items-center rounded border border-prod-base-100/35 px-3 py-1 text-xs font-medium text-prod-base-100 opacity-75 transition hover:opacity-100"
            >
              {{ t('home.reviews.see') }}
            </a>
          </div>
        </div>
      </article>
    </div>

    <div class="mt-6 flex justify-center px-4">
      <a
        :href="GOOGLE_REVIEW_URL"
        target="_blank"
        rel="noopener noreferrer"
        class="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-prod-base-100/35 px-5 py-2 text-xs font-semibold uppercase tracking-wide text-prod-primary-content transition hover:bg-prod-base-100 hover:text-prod-primary sm:text-sm"
      >
        <UIcon
          name="i-lucide-message-square-heart"
          aria-hidden="true"
          class="size-4 shrink-0"
        />
        <span>{{ t('home.reviews.leave') }}</span>
      </a>
    </div>
  </section>
</template>
