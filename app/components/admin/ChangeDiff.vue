<script setup lang="ts">
import type { ChangeDiff } from '~~/server/services/changes'
import { SETTING_LABELS } from '~~/shared/domain/settings'

const props = withDefaults(defineProps<{ changes: ChangeDiff[], limit?: number }>(), { limit: 3 })
/** Au-delà de quelques fiches, la suite se déplie : l'écran du téléphone reste lisible */
const expanded = ref(false)
const visible = computed(() => expanded.value ? props.changes : props.changes.slice(0, props.limit))
const settingLabel = (c: ChangeDiff, key: string) => c.entity === 'setting' ? SETTING_LABELS[key] ?? key : key
const hidden = computed(() => props.changes.length - visible.value.length)
</script>

<template>
  <div>
    <ul class="space-y-3">
      <li
        v-for="(c, i) in visible"
        :key="`${c.entity}-${c.entityId}-${i}`"
        class="rounded-lg bg-stone-50 p-3 text-sm"
      >
        <p class="font-medium text-stone-900">
          {{ settingLabel(c, c.name) }}
        </p>
        <p class="text-stone-600">
          {{ ENTITY_LABELS[c.entity] ?? c.entity }}, {{ c.action }}
        </p>
        <dl
          v-if="c.fields.length"
          class="mt-2 space-y-2"
        >
          <div
            v-for="f in c.fields"
            :key="f.label"
          >
            <dt class="text-stone-600">
              {{ settingLabel(c, f.label) }}
            </dt>
            <dd class="break-words">
              <p v-if="f.before !== undefined">
                <span class="sr-only">Avant : </span>
                <del class="text-stone-500 decoration-stone-400">{{ f.before }}</del>
              </p>
              <p class="font-medium text-stone-900">
                <span
                  v-if="f.before !== undefined"
                  class="sr-only"
                >Après : </span>{{ f.after }}
              </p>
            </dd>
          </div>
        </dl>
      </li>
    </ul>
    <p
      v-if="!changes.length"
      class="text-sm text-stone-600"
    >
      Aucune différence avec le contenu actuel.
    </p>
    <UButton
      v-if="hidden > 0"
      class="mt-2"
      color="neutral"
      variant="link"
      icon="i-lucide-chevron-down"
      :label="`Voir ${hidden} autre${hidden > 1 ? 's' : ''} fiche${hidden > 1 ? 's' : ''}`"
      @click="expanded = true"
    />
  </div>
</template>
