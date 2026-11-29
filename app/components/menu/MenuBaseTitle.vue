<script setup lang="ts">
const props = defineProps<{
  id?: string
  title: string
  icon: string
}>()

const words = computed(() => props.title.split(' ').filter(Boolean))
</script>

<template>
  <div
    :id="id"
    class="flex scroll-mt-24 items-center justify-center text-lg font-semibold uppercase text-prod-primary-content sm:text-xl"
  >
    <h2 class="text-center font-cinzel">
      <template
        v-for="(w, index) in words"
        :key="`${w}-${index}`"
      >
        <span :class="{ 'whitespace-nowrap': index === words.length - 1 }"><span class="font-cinzel-deco">{{ w.slice(0, 1) }}</span>{{ w.slice(1) }}<Icon
          v-if="index === words.length - 1"
          :name="icon"
          aria-hidden="true"
          class="ml-2 inline-block size-5 align-[-0.18em]"
        /></span>{{ index < words.length - 1 ? ' ' : '' }}
      </template>
    </h2>
  </div>
</template>
