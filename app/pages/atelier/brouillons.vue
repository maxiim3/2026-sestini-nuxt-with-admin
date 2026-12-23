<script setup lang="ts">
definePageMeta({ layout: 'admin', middleware: 'admin', i18n: false })
useHead({ title: 'Brouillons · Atelier' })

const tab = ref<'draft' | 'published' | 'discarded'>('draft')
const { data, status, error, refresh } = await useFetch('/api/admin/changesets/review', { query: { status: tab }, key: 'admin-changesets', lazy: true })
// En changeant d'onglet, les cartes de l'onglet précédent ne restent pas affichées sous le mauvais titre
const shown = computed(() => data.value?.filter(c => c.status === tab.value) ?? [])
const loaded = computed(() => Boolean(data.value) && (status.value !== 'pending' || shown.value.length > 0))

const EMPTY = {
  draft: 'Aucun brouillon à valider.',
  published: 'Rien n\'a encore été publié.',
  discarded: 'Aucun brouillon rejeté.',
}
</script>

<template>
  <AdminPage
    title="Brouillons"
    description="Les modifications proposées (par l'IA ou mises de côté) attendent ici votre validation. Rien n'est en ligne tant que ce n'est pas publié."
  >
    <UTabs
      v-model="tab"
      :items="[
        { label: 'À valider', value: 'draft', icon: 'i-lucide-inbox' },
        { label: 'Publiés', value: 'published', icon: 'i-lucide-check' },
        { label: 'Rejetés', value: 'discarded', icon: 'i-lucide-x' },
      ]"
      :content="false"
      class="w-full max-w-md"
    />

    <div class="w-full max-w-3xl space-y-4">
      <AdminLoadState
        :status="status"
        :error="error"
        :has-data="loaded"
        @retry="refresh()"
      >
        <AdminChangesetCard
          v-for="cs in shown"
          :key="cs.id"
          :changeset="cs"
        />
        <p
          v-if="!shown.length"
          class="py-12 text-center text-stone-600"
        >
          {{ EMPTY[tab] }}
        </p>
      </AdminLoadState>
    </div>
  </AdminPage>
</template>
