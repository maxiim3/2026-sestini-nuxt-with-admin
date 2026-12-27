<script setup lang="ts">
definePageMeta({ layout: 'admin', middleware: 'admin', i18n: false })
useHead({ title: 'Abonnés · Atelier' })

interface SubscriberRow {
  id: string
  email: string
  preferredCity: string | null
  source: string
  status: 'active' | 'unsubscribed'
  consentAt: string
  createdAt: string
}

const { data: rows, status } = await useFetch<SubscriberRow[]>('/api/admin/subscribers', {
  key: 'admin-subscribers',
})

const activeCount = computed(() => (rows.value ?? []).filter(r => r.status === 'active').length)
const unsubscribedCount = computed(() => (rows.value ?? []).filter(r => r.status !== 'active').length)
</script>

<template>
  <AdminPage
    title="Abonnés e-mail"
    description="Personnes inscrites pour recevoir les prochains emplacements, cartes de saison et nouvelles de la reprise."
  >
    <template #actions>
      <UButton
        to="/api/admin/subscribers?format=csv"
        external
        icon="i-lucide-download"
        color="neutral"
        variant="outline"
        aria-label="Exporter en CSV"
      >
        <span class="sm:hidden">Exporter</span>
        <span class="hidden sm:inline">Exporter en CSV</span>
      </UButton>
    </template>

    <div class="grid gap-4 sm:grid-cols-3">
      <UCard>
        <p class="text-xs font-medium uppercase tracking-wider text-stone-500">
          Total inscrits
        </p>
        <p class="mt-2 text-2xl font-semibold">
          {{ rows?.length ?? 0 }}
        </p>
      </UCard>
      <UCard>
        <p class="text-xs font-medium uppercase tracking-wider text-stone-500">
          Actifs
        </p>
        <p class="mt-2 text-2xl font-semibold text-emerald-700">
          {{ activeCount }}
        </p>
      </UCard>
      <UCard>
        <p class="text-xs font-medium uppercase tracking-wider text-stone-500">
          Désinscrits
        </p>
        <p class="mt-2 text-2xl font-semibold text-stone-500">
          {{ unsubscribedCount }}
        </p>
      </UCard>
    </div>

    <UCard>
      <div
        v-if="status === 'pending'"
        class="space-y-2"
      >
        <USkeleton
          v-for="n in 4"
          :key="n"
          class="h-12"
        />
      </div>

      <div
        v-else-if="!rows?.length"
        class="py-10 text-center text-stone-500"
      >
        <UIcon
          name="i-lucide-mail-open"
          class="mx-auto size-8 text-stone-400"
        />
        <p class="mt-2 font-medium text-stone-700">
          Aucun abonné pour le moment
        </p>
        <p class="mt-1 text-sm">
          Les inscriptions depuis la page d'accueil apparaîtront ici.
        </p>
      </div>

      <ul
        v-else
        class="divide-y divide-stone-100"
      >
        <li
          v-for="sub in rows"
          :key="sub.id"
          class="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
        >
          <div class="min-w-0">
            <p class="truncate font-medium text-stone-900">
              {{ sub.email }}
            </p>
            <p class="text-xs text-stone-500">
              Inscrit le {{ dateTimeFr(sub.consentAt || sub.createdAt) }}
              <template v-if="sub.preferredCity">
                · {{ sub.preferredCity }}
              </template>
              · source : {{ sub.source }}
            </p>
          </div>
          <UBadge
            :color="sub.status === 'active' ? 'success' : 'neutral'"
            variant="subtle"
            :label="sub.status === 'active' ? 'Actif' : 'Désinscrit'"
          />
        </li>
      </ul>
    </UCard>
  </AdminPage>
</template>
