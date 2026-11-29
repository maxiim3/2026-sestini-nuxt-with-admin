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
  compact?: boolean
}>(), {
  variant: 'secondary',
  external: false,
  track: undefined,
  placement: undefined,
  source: undefined,
  city: undefined,
  compact: false,
})

const localePath = useLocalePath()
const isInternal = computed(() => props.href.startsWith('/') && !props.external)
const targetTo = computed(() => (isInternal.value ? localePath(props.href) : props.href))
const trackSource = computed(() => props.source ?? props.placement)

const NuxtLink = resolveComponent('NuxtLink')
const linkComponent = computed(() => (isInternal.value ? NuxtLink : 'a'))
const linkAttrs = computed(() => (isInternal.value
  ? { to: targetTo.value }
  : {
      href: props.href,
      target: props.external ? '_blank' : undefined,
      rel: props.external ? 'noopener noreferrer' : undefined,
    }))

const innerClasses = computed(() => [
  'flex items-center',
  props.compact ? 'gap-1.5' : 'gap-2',
  props.compact ? 'min-w-0' : 'min-w-[11.25rem] md:min-w-0',
])
const discClasses = computed(() => [
  'flex shrink-0 items-center justify-center rounded-full bg-prod-primary text-prod-primary-content',
  props.compact ? 'size-8' : 'size-9',
  props.variant === 'primary' ? 'text-prod-warning' : '',
])
const iconClasses = computed(() => [
  props.compact ? 'size-5' : 'size-6',
  props.icon === 'i-lucide-navigation' ? '-translate-x-px translate-y-px' : '',
])

const buttonClasses = computed(() => [
  'mx-auto flex w-full max-w-sm items-center justify-center rounded-full font-semibold uppercase leading-tight transition duration-150 hover:scale-105 hover:shadow-lg hover:shadow-prod-accent/60 md:mx-0',
  props.compact ? 'px-2 py-1.5 text-[11px] tracking-normal' : 'py-2 pl-2.5 pr-4 text-xs tracking-wide md:w-auto md:min-w-44',
  props.variant === 'primary'
    ? 'bg-prod-warning text-prod-primary'
    : 'bg-prod-neutral text-prod-primary opacity-80 hover:opacity-100',
])
</script>

<template>
  <component
    :is="linkComponent"
    v-bind="linkAttrs"
    :class="buttonClasses"
    :data-track="track"
    :data-track-placement="placement"
    :data-track-source="trackSource"
    :data-track-city="city"
  >
    <span :class="innerClasses">
      <span
        aria-hidden="true"
        :class="discClasses"
      >
        <Icon
          :name="icon"
          :class="iconClasses"
        />
      </span>
      <span class="min-w-0 text-left leading-tight"><slot /></span>
    </span>
  </component>
</template>
