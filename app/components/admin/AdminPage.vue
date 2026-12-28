<script setup lang="ts">
defineProps<{ title: string, description?: string }>()

/** Brouillons chargés par la mise en page admin */
const { data: drafts } = useNuxtData<unknown[]>('admin-drafts')
const count = computed(() => drafts.value?.length ? changesetCount(drafts.value) : null)
const draftsLabel = computed(() => {
  if (!drafts.value) return 'Brouillons'
  return count.value ? `${count.value} brouillon${count.value === '1' ? '' : 's'} en attente` : 'Aucun brouillon'
})
</script>

<template>
  <!-- Les blocs ne rétrécissent pas (sinon le dernier est écrasé et coupé) : c'est le corps qui défile -->
  <UDashboardPanel :ui="{ body: 'gap-6 sm:gap-8 *:shrink-0' }">
    <template #header>
      <UDashboardNavbar
        :title="title"
        :ui="{ root: 'border-stone-200' }"
      >
        <template #leading>
          <UDashboardSidebarCollapse />
        </template>
        <template #right>
          <UButton
            to="/atelier/brouillons"
            icon="i-lucide-file-pen"
            :color="count ? 'warning' : 'neutral'"
            :variant="count ? 'subtle' : 'ghost'"
            class="max-sm:px-2"
            :class="count && 'text-amber-800'"
            :aria-label="draftsLabel"
          >
            <span class="hidden lg:inline">{{ draftsLabel }}</span>
            <span
              v-if="count"
              class="lg:hidden"
            >{{ count }}</span>
          </UButton>
          <slot name="actions" />
          <UButton
            to="/"
            target="_blank"
            icon="i-lucide-external-link"
            color="neutral"
            variant="ghost"
            label="Voir le site"
            class="hidden sm:inline-flex"
          />
        </template>
      </UDashboardNavbar>
    </template>
    <template #body>
      <p
        v-if="description"
        class="-mb-2 max-w-3xl text-sm text-stone-500"
      >
        {{ description }}
      </p>
      <slot />
    </template>
  </UDashboardPanel>
</template>
