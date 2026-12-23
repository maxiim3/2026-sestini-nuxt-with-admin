<script setup lang="ts">
import type { Revision } from '~/components/admin/RevisionList.vue'

definePageMeta({ layout: 'admin', middleware: 'admin', i18n: false })
useHead({ title: 'Historique · Atelier' })

const entity = ref<string | undefined>(undefined)
const { data, status, error, refresh } = await useFetch('/api/admin/revisions', {
  lazy: true,
  query: { entity, limit: 200 }, key: 'admin-revisions',
})
const { apply, pending } = useAdminWrite()

const FILTERS = [
  { label: 'Tout', value: undefined },
  { label: 'Pizzas', value: 'pizza' },
  { label: 'Cartes', value: 'menuItems' },
  { label: 'Pizza du moment', value: 'featured' },
  { label: 'Horaires', value: 'scheduleSlots' },
  { label: 'Exceptions', value: 'scheduleException' },
  { label: 'Messages', value: 'modalMessage' },
  { label: 'Réglages', value: 'setting' },
]

const toRestore = ref<Revision | null>(null)
const confirmOpen = ref(false)
function ask(revision: Revision) {
  toRestore.value = revision
  confirmOpen.value = true
}
const isCreation = computed(() => toRestore.value?.before === null)
async function restore() {
  if (!toRestore.value) return
  const title = isCreation.value ? 'Annulation d\'une création' : 'Restauration d\'une version précédente'
  // L'erreur éventuelle est déjà affichée par useAdminWrite
  await apply(title, [{ op: 'restoreRevision', revisionId: toRestore.value.id }]).catch(() => {})
  confirmOpen.value = false
}
</script>

<template>
  <AdminPage
    title="Historique"
    description="Chaque modification est conservée. « Restaurer » remet l'élément dans l'état d'avant cette modification, « Annuler » retire ce qui venait d'être créé. Les deux créent une entrée d'historique."
  >
    <div class="flex flex-wrap gap-2">
      <UButton
        v-for="f in FILTERS"
        :key="f.label"
        size="sm"
        :variant="entity === f.value ? 'solid' : 'outline'"
        :color="entity === f.value ? 'primary' : 'neutral'"
        :label="f.label"
        @click="entity = f.value"
      />
    </div>
    <UCard>
      <AdminLoadState
        :status="status"
        :error="error"
        :has-data="Boolean(data)"
        @retry="refresh()"
      >
        <AdminRevisionList
          :revisions="data ?? []"
          restorable
          @restore="ask"
        />
      </AdminLoadState>
    </UCard>

    <AdminConfirm
      v-model:open="confirmOpen"
      :title="isCreation ? 'Annuler cette création ?' : 'Restaurer l\'état précédent ?'"
      :description="isCreation ? 'L\'élément est retiré du site et archivé. Vous pourrez le rétablir.' : 'L\'élément revient à son état d\'avant cette modification, y compris si d\'autres ont eu lieu depuis.'"
      :confirm-label="isCreation ? 'Annuler la création' : 'Restaurer'"
      cancel-label="Retour"
      color="warning"
      :loading="pending"
      @confirm="restore"
    />
  </AdminPage>
</template>
