<script setup lang="ts">
const props = withDefaults(defineProps<{
  placement: string
  showCityLink?: boolean
}>(), {
  showCityLink: false,
})

const { data } = useSite()
const brand = useBrand()
const contact = useContact()

/** Ce soir s'il reste du service, sinon le prochain jour ouvert */
const nextOpening = computed(() => data.value?.nextOpening ?? null)
</script>

<template>
  <aside
    v-if="nextOpening"
    aria-label="Emplacement du camion ce soir"
    class="flex w-full max-w-2xl flex-col gap-3 rounded-xl border border-prod-primary/25 bg-prod-base-200/90 px-4 py-3 text-left text-prod-primary shadow-md backdrop-blur-sm md:flex-row md:items-center md:justify-between md:gap-4"
  >
    <div class="min-w-0 flex-1">
      <p class="font-cinzel text-sm font-semibold uppercase tracking-wide text-coconut-200 sm:text-base">
        {{ nextOpening.label }}, le camion est à {{ nextOpening.city }}
      </p>
      <p class="mt-0.5 text-xs text-prod-primary/90 sm:text-sm">
        <span class="font-semibold capitalize">{{ nextOpening.dayName }}</span> dès {{ nextOpening.openingLabel }}
        <template v-if="nextOpening.location.name">
          · {{ nextOpening.location.name }}
        </template>,
        {{ nextOpening.location.address }}
      </p>
      <NuxtLink
        v-if="showCityLink"
        :to="`/${nextOpening.citySlug}`"
        class="mt-1 inline-block text-xs font-medium text-coconut-300 underline underline-offset-4 hover:text-coconut-100"
      >
        Infos et horaires à {{ nextOpening.city }}
      </NuxtLink>
    </div>

    <div class="flex shrink-0 items-center gap-2">
      <a
        :href="directionsUrl(nextOpening.location)"
        target="_blank"
        rel="noopener noreferrer"
        :aria-label="`Itinéraire Google Maps vers ${nextOpening.city}`"
        class="inline-flex min-h-[44px] flex-1 touch-manipulation items-center justify-center gap-1.5 rounded-full border border-prod-primary/40 bg-prod-base-100 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-prod-primary transition hover:border-prod-primary hover:bg-prod-base-300 active:scale-95 md:flex-initial"
        data-track="maps_clicked"
        :data-track-placement="props.placement"
        :data-track-city="nextOpening.city"
      >
        <Icon
          name="i-lucide-navigation"
          aria-hidden="true"
          class="size-4 shrink-0"
        />
        <span>Itinéraire</span>
      </a>
      <a
        :href="contact.phoneHref"
        :aria-label="`Appeler ${brand.name} au ${contact.phone}`"
        class="inline-flex min-h-[44px] flex-1 touch-manipulation items-center justify-center gap-1.5 rounded-full bg-prod-warning px-4 py-2 text-xs font-semibold uppercase tracking-wide text-prod-primary transition hover:brightness-110 active:scale-95 md:flex-initial"
        data-track="call_clicked"
        :data-track-source="props.placement"
      >
        <Icon
          name="i-lucide-phone"
          aria-hidden="true"
          class="size-4 shrink-0"
        />
        <span>Appeler</span>
      </a>
    </div>
  </aside>
</template>
