<script setup lang="ts">
import type { ChangesetView } from '~~/server/services/changesets'

const props = defineProps<{ changeset: ChangesetView }>()

const toast = useToast()
const asking = ref<'publish' | 'discard'>('publish')
const busy = ref(false)
const open = ref(false)
/** L'action reste en mémoire pendant la fermeture animée, pour que le texte ne change pas sous les yeux */
function ask(action: 'publish' | 'discard') {
  asking.value = action
  open.value = true
}
const isDraft = computed(() => props.changeset.status === 'draft')

async function decide() {
  const action = asking.value
  busy.value = true
  try {
    await $fetch(`/api/admin/changesets/${props.changeset.id}`, { method: 'POST', body: { action } })
    toast.add({ title: action === 'publish' ? 'Brouillon publié' : 'Brouillon rejeté', color: action === 'publish' ? 'success' : 'neutral' })
  }
  catch (error) {
    toast.add({ title: action === 'publish' ? 'Publication impossible' : 'Rejet impossible', description: adminErrorText(error), color: 'error', icon: 'i-lucide-triangle-alert' })
  }
  finally {
    busy.value = false
    open.value = false
    await refreshNuxtData()
  }
}
</script>

<template>
  <UCard :aria-label="changeset.title">
    <p class="font-semibold">
      {{ changeset.title }}
    </p>
    <p class="text-sm text-stone-600">
      <UIcon
        :name="changeset.authorType === 'token' ? 'i-lucide-bot' : 'i-lucide-user'"
        class="mr-1 inline-block size-3.5 align-[-2px]"
      />
      {{ changeset.authorLabel }}, {{ dateTimeFr(changeset.createdAt) }}
      <template v-if="changeset.decidedAt">
        <br>{{ changeset.status === 'published' ? 'Publié' : 'Rejeté' }} par {{ changeset.decidedBy }}, {{ dateTimeFr(changeset.decidedAt) }}
      </template>
    </p>

    <UAlert
      v-if="changeset.blocked"
      class="mt-3"
      color="error"
      variant="subtle"
      icon="i-lucide-triangle-alert"
      title="Ce brouillon n'est plus publiable"
      :description="changeset.blocked"
    />
    <UAlert
      v-else-if="changeset.needsHuman.length"
      class="mt-3"
      color="warning"
      variant="subtle"
      icon="i-lucide-shield-alert"
      title="Votre accord est nécessaire"
      :ui="{ title: 'text-stone-900', description: 'text-stone-700', icon: 'text-amber-700' }"
    >
      <template #description>
        Ce changement :
        <ul class="list-disc pl-5">
          <li
            v-for="reason in changeset.needsHuman"
            :key="reason"
          >
            {{ reason }}
          </li>
        </ul>
      </template>
    </UAlert>

    <AdminChangeDiff
      v-if="changeset.status !== 'discarded' && (changeset.changes.length || !changeset.blocked)"
      class="mt-3"
      :changes="changeset.changes"
    />

    <div
      v-if="isDraft"
      class="mt-4 grid grid-cols-2 gap-2 sm:flex sm:justify-end"
      :class="changeset.blocked ? 'grid-cols-1' : ''"
    >
      <UButton
        color="neutral"
        variant="outline"
        size="xl"
        block
        class="sm:w-auto"
        label="Rejeter"
        @click="ask('discard')"
      />
      <UButton
        v-if="!changeset.blocked"
        size="xl"
        block
        class="sm:w-auto"
        icon="i-lucide-send"
        label="Publier"
        @click="ask('publish')"
      />
    </div>

    <AdminConfirm
      v-model:open="open"
      :title="asking === 'discard' ? 'Rejeter ce brouillon ?' : 'Publier ce brouillon ?'"
      :description="asking === 'discard' ? `« ${changeset.title} » ne sera pas mis en ligne.` : `« ${changeset.title} » sera visible sur le site d'ici une minute. Vous pourrez l'annuler.`"
      :confirm-label="asking === 'discard' ? 'Rejeter le brouillon' : 'Publier maintenant'"
      :color="asking === 'discard' ? 'error' : 'primary'"
      :loading="busy"
      @confirm="decide"
    />
  </UCard>
</template>
