<script setup lang="ts">
withDefaults(defineProps<{
  dark?: boolean
}>(), {
  dark: false,
})
</script>

<template>
  <div class="mx-auto size-24 animate-spin rounded-full [animation-duration:6s] sm:size-32">
    <SiteLogoRounded
      class="size-full"
      :class="dark ? 'fill-prod-base-100' : 'fill-coconut-100'"
    />
  </div>
</template>
