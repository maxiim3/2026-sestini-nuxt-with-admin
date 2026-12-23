<script setup lang="ts">
/** Chargement, erreur avec nouvel essai, ou contenu : le même comportement sur chaque écran */
defineProps<{ status: string, error?: unknown, hasData: boolean }>()
const emit = defineEmits<{ retry: [] }>()
</script>

<template>
  <!-- Un échec au rafraîchissement laisse les données déjà affichées, avec l'alerte au-dessus -->
  <UAlert
    v-if="error"
    color="error"
    variant="subtle"
    icon="i-lucide-triangle-alert"
    title="Chargement impossible"
    :description="adminErrorText(error)"
    :actions="[{ label: 'Réessayer', color: 'error', variant: 'outline', size: 'md', loading: status === 'pending', onClick: () => emit('retry') }]"
  />
  <slot v-if="hasData" />
  <div
    v-else-if="!error"
    class="space-y-3"
    role="status"
    aria-label="Chargement"
  >
    <USkeleton
      v-for="n in 3"
      :key="n"
      class="h-24 w-full"
    />
  </div>
</template>
