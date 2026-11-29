<script setup lang="ts">
defineProps<{
  id?: string
  as?: 'h1' | 'h2'
  light?: boolean
}>()
</script>

<template>
  <div class="prod-fade-up flex items-center justify-center gap-2">
    <span
      aria-hidden="true"
      class="h-0 w-8 shrink-0 border xs:w-12"
      :class="light ? 'border-prod-base-100' : 'border-prod-primary/80'"
    />
    <component
      :is="as ?? 'h2'"
      :id="id"
      class="text-center font-cinzel text-xl font-semibold md:text-2xl"
      :class="light ? 'text-prod-primary-content' : 'text-prod-primary'"
    >
      <slot />
    </component>
    <span
      aria-hidden="true"
      class="h-0 w-8 shrink-0 border xs:w-12"
      :class="light ? 'border-prod-base-100' : 'border-prod-primary/80'"
    />
  </div>
</template>
