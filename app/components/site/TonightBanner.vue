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
const closure = computed(() => data.value?.closure ?? null)
</script>

<template>
  <aside
    v-if="closure || nextOpening"
    :aria-label="closure ? 'Fermeture exceptionnelle' : 'Emplacement du camion ce soir'"
    class="flex w-full max-w-2xl flex-col gap-3.5 border-y border-[#f9efd9]/15 border-l-2 border-l-[#e0aa3e] bg-[#141718]/85 px-4 py-3.5 text-left text-prod-primary backdrop-blur-sm sm:px-5 md:flex-row md:items-center md:justify-between md:gap-5"
  >
    <div class="min-w-0 flex-1">
      <template v-if="closure">
        <p class="font-cinzel text-sm font-semibold uppercase tracking-[0.06em] text-coconut-200 sm:text-base">
          {{ closure.title }}
        </p>
        <p
          v-if="closure.note"
          class="mt-1 text-xs leading-relaxed text-prod-primary/90 sm:text-sm"
        >
          {{ closure.note }}
        </p>
        <p
          v-if="nextOpening"
          class="mt-1 text-xs leading-relaxed text-prod-primary/80 sm:text-sm"
        >
          Réouverture {{ nextOpening.label.toLowerCase() }} dès {{ nextOpening.openingLabel }} à {{ nextOpening.city }}
        </p>
        <NuxtLink
          v-if="showCityLink && nextOpening"
          :to="`/${nextOpening.citySlug}`"
          class="mt-1.5 inline-block text-xs font-medium text-[#e0aa3e] underline decoration-[#e0aa3e]/50 underline-offset-4 transition hover:text-coconut-100 hover:decoration-coconut-100"
        >
          Infos et horaires à {{ nextOpening.city }}
        </NuxtLink>
      </template>

      <template v-else-if="nextOpening">
        <p class="font-cinzel text-sm font-semibold uppercase tracking-[0.06em] text-coconut-200 sm:text-base">
          {{ nextOpening.label }}, le camion est à {{ nextOpening.city }}
        </p>
        <p class="mt-1 text-xs leading-relaxed text-prod-primary/85 sm:text-sm">
          <span class="font-semibold capitalize text-prod-primary">{{ nextOpening.dayName }}</span> dès {{ nextOpening.openingLabel }}
          <template v-if="nextOpening.location.name">
            · {{ nextOpening.location.name }}
          </template>,
          {{ nextOpening.location.address }}
        </p>
        <NuxtLink
          v-if="showCityLink"
          :to="`/${nextOpening.citySlug}`"
          class="mt-1.5 inline-block text-xs font-medium text-[#e0aa3e] underline decoration-[#e0aa3e]/50 underline-offset-4 transition hover:text-coconut-100 hover:decoration-coconut-100"
        >
          Infos et horaires à {{ nextOpening.city }}
        </NuxtLink>
      </template>
    </div>

    <div
      v-if="!closure && nextOpening"
      class="flex shrink-0 items-center gap-2"
    >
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
