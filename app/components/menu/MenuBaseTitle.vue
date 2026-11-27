<script setup lang="ts">
const props = defineProps<{
  id?: string
  title: string
  icon: string
}>()

const words = computed(() => props.title.split(' ').filter(Boolean))
</script>

<template>
  <span
    :id="id"
    class="flex scroll-mt-24 items-center justify-center gap-2 text-lg font-semibold uppercase text-prod-primary-content sm:text-xl"
  >
    <h2 class="font-cinzel">
      <span
        v-for="(w, index) in words"
        :key="`${w}-${index}`"
      >
        <span class="font-cinzel-deco">{{ w.slice(0, 1) }}</span>{{ w.slice(1) }}{{ index < words.length - 1 ? ' ' : '' }}
      </span>
    </h2>
    <UIcon
      :name="icon"
      aria-hidden="true"
      class="size-5 shrink-0"
    />
  </span>
</template>
