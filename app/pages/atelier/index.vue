<script setup lang="ts">
import { formatDayMonthFr, formatHour } from '~~/shared/domain/dates'

definePageMeta({ layout: 'admin', middleware: 'admin', i18n: false })
useHead({ title: 'Accueil · Atelier' })

const toast = useToast()
const { data, status, error, refresh } = await useFetch('/api/admin/home', { key: 'admin-home', lazy: true })

const asking = ref<'undo' | 'tonight'>('tonight')
const busy = ref(false)
const open = ref(false)
/** L'action reste en mémoire pendant la fermeture animée, pour que le texte ne change pas sous les yeux */
function ask(action: 'undo' | 'tonight') {
  asking.value = action
  open.value = true
}

const tonight = computed(() => data.value?.tonight)
const tonightText = computed(() => {
  const t = tonight.value
  if (!t) return { title: '', detail: '' }
  const place = [t.city, t.opensAt ? `dès ${formatHour(t.opensAt)}` : null].filter(Boolean).join(', ')
  if (t.closedUntil) return { title: `Fermé jusqu'au ${formatDayMonthFr(t.closedUntil)}`, detail: 'Vous pouvez rouvrir pour ce soir seulement.' }
  switch (t.status) {
    case 'open-now': return { title: 'Ouvert en ce moment', detail: place }
    case 'opens-later': return { title: 'Ouvert ce soir', detail: place }
    case 'closed-now': return { title: 'Service terminé pour ce soir', detail: place }
    default: return t.action === 'reopen'
      ? { title: 'Fermé ce soir', detail: 'Le site affiche la fermeture et masque le bouton Appeler.' }
      : { title: 'Pas de service ce soir', detail: 'Pour ouvrir exceptionnellement, ajoutez une ouverture dans Lieux & horaires.' }
  }
})

const confirm = computed(() => {
  if (asking.value === 'undo') {
    return {
      title: 'Annuler ce changement ?',
      description: `« ${data.value?.lastChange?.title} » : le site revient à l'état d'avant, d'ici une minute.`,
      label: 'Annuler le changement',
      color: 'warning' as const,
    }
  }
  if (tonight.value?.action === 'reopen') {
    return {
      title: 'Rouvrir ce soir ?',
      description: tonight.value.closedUntil
        ? 'Le site annonce le service de ce soir. La fermeture reprend dès demain.'
        : 'Le site annonce de nouveau le service de ce soir.',
      label: 'Rouvrir ce soir',
      color: 'primary' as const,
    }
  }
  return {
    title: 'Fermer ce soir ?',
    description: 'Le site affiche « Fermé aujourd\'hui » et masque les boutons Appeler et Itinéraire. Vous pourrez rouvrir ici.',
    label: 'Fermer ce soir',
    color: 'error' as const,
  }
})

async function run() {
  busy.value = true
  const undoing = asking.value === 'undo'
  const action = tonight.value?.action
  try {
    await adminTurn(async () => {
      if (undoing) await $fetch(`/api/admin/changesets/${data.value!.lastChange!.id}/undo`, { method: 'POST' })
      else await $fetch('/api/admin/tonight', { method: 'POST', body: { action, date: tonight.value!.date } })
    })
    toast.add({ title: undoing ? 'Changement annulé' : action === 'close' ? 'Fermeture publiée' : 'Réouverture publiée', color: 'success', icon: 'i-lucide-check' })
  }
  catch (e) {
    toast.add({ title: 'Action impossible', description: adminErrorText(e), color: 'error', icon: 'i-lucide-triangle-alert' })
  }
  finally {
    busy.value = false
    open.value = false
    await refreshNuxtData()
  }
}
</script>

<template>
  <AdminPage title="Accueil">
    <div class="w-full max-w-2xl space-y-8">
      <AdminLoadState
        :status="status"
        :error="error"
        :has-data="Boolean(data)"
        @retry="refresh()"
      >
        <template v-if="data">
          <UAlert
            v-if="data.demoDatabase"
            color="warning"
            variant="subtle"
            icon="i-lucide-database"
            title="Base de démonstration"
            description="Aucune base Turso n'est configurée : les modifications seront perdues au prochain redémarrage du serveur."
          />

          <section aria-labelledby="ce-soir">
            <h2
              id="ce-soir"
              class="mb-3 text-lg font-semibold"
            >
              Ce soir
            </h2>
            <UCard>
              <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p class="font-semibold">
                    {{ tonightText.title }}
                  </p>
                  <p class="text-sm text-stone-600">
                    {{ tonightText.detail }}
                  </p>
                </div>
                <UButton
                  v-if="data.tonight.action"
                  size="xl"
                  block
                  class="shrink-0 sm:w-auto"
                  :color="data.tonight.action === 'close' ? 'error' : 'primary'"
                  :variant="data.tonight.action === 'close' ? 'outline' : 'solid'"
                  :icon="data.tonight.action === 'close' ? 'i-lucide-moon' : 'i-lucide-sun'"
                  :label="data.tonight.action === 'close' ? 'Fermer ce soir' : 'Rouvrir ce soir'"
                  @click="ask('tonight')"
                />
                <UButton
                  v-else-if="data.tonight.status === 'closed-today'"
                  to="/atelier/horaires"
                  size="xl"
                  block
                  class="shrink-0 sm:w-auto"
                  color="neutral"
                  variant="outline"
                  label="Lieux & horaires"
                />
              </div>
            </UCard>
          </section>

          <section aria-labelledby="a-valider">
            <h2
              id="a-valider"
              class="mb-3 text-lg font-semibold"
            >
              {{ data.drafts.length ? `À valider (${changesetCount(data.drafts)})` : 'À valider' }}
            </h2>
            <div class="space-y-4">
              <AdminChangesetCard
                v-for="draft in data.drafts"
                :key="draft.id"
                :changeset="draft"
              />
              <UCard v-if="!data.drafts.length">
                <p class="text-stone-600">
                  Rien à valider. Les propositions de votre agent apparaîtront ici.
                </p>
              </UCard>
            </div>
          </section>

          <section aria-labelledby="dernier-changement">
            <h2
              id="dernier-changement"
              class="mb-3 text-lg font-semibold"
            >
              Dernier changement
            </h2>
            <UCard>
              <template v-if="data.lastChange">
                <p class="font-semibold">
                  {{ data.lastChange.title }}
                </p>
                <p class="text-sm text-stone-600">
                  Publié par {{ data.lastChange.decidedBy }}, {{ dateTimeFr(data.lastChange.decidedAt) }}
                </p>
                <AdminChangeDiff
                  class="mt-3"
                  :changes="data.lastChange.changes"
                  :limit="1"
                />
                <p
                  v-if="data.lastChange.blocked"
                  class="mt-3 text-sm text-stone-600"
                >
                  Ce changement ne peut pas être annulé d'ici : {{ data.lastChange.blocked }}
                </p>
                <div
                  v-else
                  class="mt-4 sm:flex sm:justify-end"
                >
                  <UButton
                    size="xl"
                    block
                    class="sm:w-auto"
                    color="neutral"
                    variant="outline"
                    icon="i-lucide-undo-2"
                    label="Annuler ce changement"
                    @click="ask('undo')"
                  />
                </div>
              </template>
              <p
                v-else
                class="text-stone-600"
              >
                Aucun changement publié pour l'instant.
              </p>
            </UCard>
          </section>
        </template>
      </AdminLoadState>
    </div>

    <AdminConfirm
      v-model:open="open"
      :title="confirm.title"
      :description="confirm.description"
      :confirm-label="confirm.label"
      cancel-label="Retour"
      :color="confirm.color"
      :loading="busy"
      @confirm="run"
    />
  </AdminPage>
</template>
