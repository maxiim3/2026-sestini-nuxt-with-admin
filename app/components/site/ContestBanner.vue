<script setup lang="ts">
import { isContestFeatureEnabled } from '~~/shared/domain/contest'

interface ActiveContest {
  slug: string
  title: string
  tagline: string
  startsAt: string
  endsAt: string
}

const contestEnabled = isContestFeatureEnabled(useRuntimeConfig().public.features?.contest)

const { data } = await useFetch<{ contest: ActiveContest | null }>('/api/public/contests/active', {
  key: 'public-active-contest',
  server: false,
  immediate: contestEnabled,
})

const dismissed = ref(true)
const contest = computed(() => data.value?.contest ?? null)

function storageKey(slug: string) {
  return `sestini:contest-banner-dismissed:${slug}`
}

watch(contest, (current) => {
  if (!current || !import.meta.client) {
    dismissed.value = true
    return
  }
  try {
    dismissed.value = window.localStorage.getItem(storageKey(current.slug)) === '1'
  }
  catch {
    dismissed.value = false
  }
}, { immediate: true })

function dismiss() {
  dismissed.value = true
  if (contest.value && import.meta.client) {
    try {
      window.localStorage.setItem(storageKey(contest.value.slug), '1')
    }
    catch {
      // Stockage local indisponible
    }
  }
}

const visible = computed(() => contestEnabled && Boolean(contest.value) && !dismissed.value)
</script>

<template>
  <Transition name="prod-modal">
    <aside
      v-if="visible && contest"
      aria-label="Jeu concours en cours"
      class="fixed inset-x-3 bottom-20 z-40 mx-auto max-w-2xl rounded-2xl border border-coconut-300/40 bg-prod-base-100/95 px-4 py-3 text-prod-primary shadow-2xl backdrop-blur sm:px-5 md:bottom-4"
    >
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="min-w-0 flex-1">
          <p class="font-cinzel text-xs font-semibold uppercase tracking-wider text-coconut-200">
            {{ contest.title }}
          </p>
          <p class="mt-0.5 text-sm font-medium text-prod-primary">
            {{ contest.tagline }}
            <span class="text-woodsmoke-200">· Gratuit, sans obligation d’achat.</span>
          </p>
        </div>

        <div class="flex shrink-0 items-center gap-2">
          <NuxtLink
            :to="`/jeu/${contest.slug}?source=site`"
            class="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-prod-secondary px-4 py-2 text-xs font-semibold uppercase tracking-wide text-prod-primary transition hover:bg-coconut-700"
            data-track="contest_banner_clicked"
            :data-track-contest="contest.slug"
          >
            <UIcon
              name="i-lucide-gift"
              class="size-4"
            />
            Je participe
          </NuxtLink>

          <button
            type="button"
            aria-label="Fermer le bandeau du jeu"
            class="inline-flex size-9 items-center justify-center rounded-full border border-prod-primary/25 text-prod-primary transition hover:bg-prod-base-200"
            @click="dismiss"
          >
            <UIcon
              name="i-lucide-x"
              class="size-4"
            />
          </button>
        </div>
      </div>
    </aside>
  </Transition>
</template>
