<script setup lang="ts">
const props = withDefaults(defineProps<{
  href: string
  variant?: 'primary' | 'secondary'
  icon: string
  external?: boolean
  track?: string
  placement?: string
  source?: string
  city?: string
}>(), {
  variant: 'secondary',
  external: false,
  track: undefined,
  placement: undefined,
  source: undefined,
  city: undefined,
})

const localePath = useLocalePath()
const isInternal = computed(() => props.href.startsWith('/') && !props.external)
const targetTo = computed(() => (isInternal.value ? localePath(props.href) : props.href))
const trackSource = computed(() => props.source ?? props.placement)

const buttonClasses = computed(() => [
  'mx-auto flex w-full max-w-sm items-center justify-center gap-2 rounded-full px-3 py-2 text-xs font-semibold uppercase leading-tight tracking-wide transition duration-150 hover:scale-105 hover:shadow-lg hover:shadow-prod-accent/60 md:mx-0 md:w-44',
  props.variant === 'primary'
    ? 'bg-prod-warning text-prod-primary'
    : 'bg-prod-neutral text-prod-primary opacity-80 hover:opacity-100',
])
</script>

<template>
  <NuxtLink
    v-if="isInternal"
    :to="targetTo"
    :class="buttonClasses"
    :data-track="track"
    :data-track-placement="placement"
    :data-track-source="trackSource"
    :data-track-city="city"
  >
    <span
      aria-hidden="true"
      class="flex size-9 shrink-0 items-center justify-center rounded-full bg-prod-primary text-prod-primary-content"
      :class="variant === 'primary' ? 'text-prod-warning' : ''"
    >
      <UIcon
        :name="icon"
        class="size-6"
      />
    </span>
    <span class="text-left leading-tight"><slot /></span>
  </NuxtLink>
  <a
    v-else
    :href="href"
    :class="buttonClasses"
    :target="external ? '_blank' : undefined"
    :rel="external ? 'noopener noreferrer' : undefined"
    :data-track="track"
    :data-track-placement="placement"
    :data-track-source="trackSource"
    :data-track-city="city"
  >
    <span
      aria-hidden="true"
      class="flex size-9 shrink-0 items-center justify-center rounded-full bg-prod-primary text-prod-primary-content"
      :class="variant === 'primary' ? 'text-prod-warning' : ''"
    >
      <UIcon
        :name="icon"
        class="size-6"
      />
    </span>
    <span class="text-left leading-tight"><slot /></span>
  </a>
</template>
