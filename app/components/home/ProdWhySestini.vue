<script setup lang="ts">
const { t } = useI18n()
const promises = [
  { key: 'dough', icon: 'i-lucide-wheat' },
  { key: 'fire', icon: 'i-lucide-flame' },
  { key: 'produce', icon: 'i-lucide-salad' },
]
</script>

<template>
  <section
    aria-labelledby="pourquoi-title"
    class="bg-prod-base-100 px-4 py-16 text-prod-primary md:py-24"
  >
    <div class="mx-auto flex max-w-4xl flex-col items-center gap-8 text-center">
      <SiteProdSectionTitle id="pourquoi-title">
        {{ t('home.why.title') }}
      </SiteProdSectionTitle>

      <ul class="grid w-full gap-10 md:grid-cols-3 md:gap-6">
        <li
          v-for="(item, index) in promises"
          :key="item.key"
          class="prod-fade-up flex flex-col items-center gap-3"
          :style="{ animationDelay: `${index * 80}ms` }"
        >
          <UIcon
            :name="item.icon"
            aria-hidden="true"
            class="size-10 text-spice-500"
          />
          <h3 class="font-cinzel text-base font-semibold uppercase md:text-lg">
            {{ t(`home.why.${item.key}.title`) }}
          </h3>
          <p class="max-w-xs text-sm md:text-base">
            {{ t(`home.why.${item.key}.text`) }}
          </p>
        </li>
      </ul>
    </div>
  </section>
</template>
