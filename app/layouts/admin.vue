<script setup lang="ts">
import { DEFAULT_BRAND } from '~~/shared/domain/brand'
import { isContestFeatureEnabled } from '~~/shared/domain/contest'

const { user, clear } = useUserSession()
const contestEnabled = isContestFeatureEnabled(useRuntimeConfig().public.features?.contest)
const { data: drafts, refresh: refreshDrafts } = await useFetch('/api/admin/changesets', { query: { status: 'draft' }, key: 'admin-drafts' })

const route = useRoute()
// Un agent a pu proposer un brouillon depuis la dernière page
watch(() => route.path, () => refreshDrafts())
const isHome = computed(() => route.path.replace(/\/$/, '') === ADMIN_HOME.to)
// Ouvert sur une page avancée, replié sur l'accueil ; l'utilisateur garde la main ensuite
const advancedOpen = ref(!isHome.value)
watch(isHome, home => home || (advancedOpen.value = true))

const items = computed(() => {
  const badge = drafts.value?.length ? String(drafts.value.length) : undefined
  return [
    { ...ADMIN_HOME, exact: true, badge },
    {
      label: 'Avancé',
      icon: 'i-lucide-sliders-horizontal',
      value: 'avance',
      children: ADMIN_NAV
        .filter(item => contestEnabled || item.to !== '/atelier/jeux')
        .map(item => ({ ...item, badge: item.to === '/atelier/brouillons' ? badge : undefined })),
    },
  ]
})

const { asking, leave, confirmLeave, removeGuard } = useLeaveGuard()

async function logout() {
  if (!await confirmLeave()) return
  await clear()
  removeGuard()
  await navigateTo('/atelier/connexion')
}

useHead({ htmlAttrs: { lang: 'fr' }, bodyAttrs: { class: 'atelier' }, meta: [{ name: 'robots', content: 'noindex, nofollow' }] })
</script>

<template>
  <UApp>
    <UDashboardGroup class="bg-white font-sans text-stone-900">
      <a
        href="#contenu"
        class="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2"
      >Aller au contenu</a>
      <UDashboardSidebar
        collapsible
        resizable
        :ui="{ root: 'bg-stone-50 border-stone-200', footer: 'border-t border-stone-200' }"
      >
        <template #header="{ collapsed }">
          <NuxtLink
            to="/atelier"
            class="flex items-center gap-2.5"
          >
            <span class="grid size-8 shrink-0 place-items-center rounded-lg bg-charbon-950">
              <img
                src="/brand/emblem.svg"
                alt=""
                class="h-4 w-auto"
              >
            </span>
            <span
              v-if="!collapsed"
              class="leading-tight"
            >
              <span class="block font-display text-sm font-semibold tracking-wider">{{ DEFAULT_BRAND.shortName }}</span>
              <span class="block text-xs text-stone-500">Atelier</span>
            </span>
          </NuxtLink>
        </template>

        <template #default="{ collapsed }">
          <UNavigationMenu
            :model-value="advancedOpen ? ['avance'] : []"
            type="multiple"
            :collapsed="collapsed"
            :items="items"
            orientation="vertical"
            @update:model-value="v => advancedOpen = (v ?? []).includes('avance')"
          />
        </template>

        <template #footer="{ collapsed }">
          <div class="flex w-full items-center gap-2">
            <UAvatar
              :alt="user?.name ?? user?.email"
              size="sm"
            />
            <div
              v-if="!collapsed"
              class="min-w-0 flex-1"
            >
              <p class="truncate text-sm font-medium">
                {{ user?.name ?? 'Connecté' }}
              </p>
              <p class="truncate text-xs text-stone-500">
                {{ user?.email }}
              </p>
            </div>
            <UButton
              icon="i-lucide-log-out"
              color="neutral"
              variant="ghost"
              aria-label="Se déconnecter"
              @click="logout"
            />
          </div>
        </template>
      </UDashboardSidebar>

      <main
        id="contenu"
        tabindex="-1"
        class="flex min-w-0 flex-1 outline-none"
      >
        <slot />
      </main>
      <!-- Au-dessus du panneau d'édition resté ouvert -->
      <AdminConfirm
        v-model:open="asking"
        :ui="{ overlay: 'z-50', content: 'z-50' }"
        title="Quitter sans enregistrer ?"
        description="Vos modifications sur cette page ne sont pas enregistrées : elles seront perdues."
        confirm-label="Quitter sans enregistrer"
        cancel-label="Rester sur la page"
        @confirm="leave"
      />
    </UDashboardGroup>
  </UApp>
</template>
