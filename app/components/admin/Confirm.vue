<script setup lang="ts">
/** Petite confirmation avant une action destructrice (archivage, suppression) */
withDefaults(defineProps<{
  title: string
  description?: string
  confirmLabel?: string
  /** « Retour » quand l'action confirmée est elle-même une annulation */
  cancelLabel?: string
  color?: 'error' | 'warning' | 'primary'
  loading?: boolean
}>(), { confirmLabel: 'Confirmer', cancelLabel: 'Annuler', color: 'error' })
const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ confirm: [] }>()
</script>

<template>
  <UModal
    v-model:open="open"
    :title="title"
    :description="description"
  >
    <template #footer>
      <div class="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <UButton
          size="xl"
          class="justify-center"
          color="neutral"
          variant="outline"
          :label="cancelLabel"
          @click="open = false"
        />
        <UButton
          size="xl"
          class="justify-center"
          :color="color"
          :label="confirmLabel"
          :loading="loading"
          @click="emit('confirm')"
        />
      </div>
    </template>
  </UModal>
</template>
