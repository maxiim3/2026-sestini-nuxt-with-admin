<script setup lang="ts">
import type { ChangesetView, DraftReview } from '~~/server/services/changesets'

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

const review = ref<DraftReview | null>(null)
const reviewError = ref<unknown>(null)
const changes = computed(() => isDraft.value ? review.value?.changes : props.changeset.changes)

let gone = false
onBeforeUnmount(() => gone = true)
/** Relecture demandée à chaque nouvelle liste : publier un brouillon peut en périmer un autre */
async function loadReview() {
  const { changeset } = props
  review.value = null
  reviewError.value = null
  if (!isDraft.value) return
  const outdated = () => gone || props.changeset !== changeset
  try {
    await adminTurn(async () => {
      if (outdated()) return
      const result = await $fetch('/api/admin/changesets/review', { query: { id: changeset.id } })
      if (!outdated()) review.value = result
    })
  }
  catch (error) {
    if (!outdated()) reviewError.value = error
  }
}
watch(() => props.changeset, loadReview, { immediate: true })

async function decide() {
  const action = asking.value
  busy.value = true
  try {
    await adminTurn(async () => {
      await $fetch(`/api/admin/changesets/${props.changeset.id}`, { method: 'POST', body: { action } })
    })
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

    <div
      v-if="isDraft && !review"
      class="mt-3"
    >
      <AdminLoadState
        :status="reviewError ? 'error' : 'pending'"
        :error="reviewError"
        :has-data="false"
        :rows="1"
        @retry="loadReview()"
      />
    </div>
    <UAlert
      v-else-if="review?.blocked"
      class="mt-3"
      color="error"
      variant="subtle"
      icon="i-lucide-triangle-alert"
      title="Ce brouillon n'est plus publiable"
      :description="review.blocked"
    />
    <UAlert
      v-else-if="review?.needsHuman.length"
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
            v-for="reason in review.needsHuman"
            :key="reason"
          >
            {{ reason }}
          </li>
        </ul>
      </template>
    </UAlert>

    <AdminChangeDiff
      v-if="changes && changeset.status !== 'discarded' && (changes.length || !review?.blocked)"
      class="mt-3"
      :changes="changes"
    />

    <div
      v-if="isDraft"
      class="mt-4 grid grid-cols-2 gap-2 sm:flex sm:justify-end"
      :class="review?.blocked ? 'grid-cols-1' : ''"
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
        v-if="!review?.blocked"
        :disabled="!review"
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
