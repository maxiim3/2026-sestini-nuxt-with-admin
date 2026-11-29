<script setup lang="ts">
import type { TypicalGroup } from '~~/shared/domain/schedule'
import type { PrintText } from '~/utils/print-text'

/** Semaine type regroupée par lieu : « Mer. · Ven. — Pignan » */
const props = defineProps<{ text: PrintText, groups: TypicalGroup[], rows?: boolean }>()

const opensAt = computed(() => {
  const hours = new Set(props.groups.flatMap(g => g.days.map(d => d.opensAt)))
  return hours.size === 1 ? [...hours][0] : null
})
</script>

<template>
  <div
    class="pr-week"
    :class="{ 'pr-week--rows': rows }"
  >
    <p class="pr-eyebrow pr-week__label">
      <span class="pr-rule" />
      {{ text.t('whereToFind') }}<template v-if="opensAt">
        · {{ text.t('from') }} {{ text.hour(opensAt) }}
      </template>
      <span class="pr-rule" />
    </p>
    <ul class="pr-week__list">
      <li
        v-for="g in groups"
        :key="g.location.id"
        class="pr-week__item"
      >
        <span class="pr-week__days">{{ g.days.map(d => text.weekday(d.weekday, rows ? 'short' : 'long')).join(' · ') }}</span>
        <span class="pr-week__city">{{ g.city }}</span>
        <span class="pr-week__place">{{ g.location.name }}</span>
      </li>
    </ul>
  </div>
</template>
