<script setup lang="ts">
const route = useRoute()
const { t } = useI18n()
const { contact } = useSiteSettings()
const closure = useClosure()
const visible = ref(false)

function updateVisibility() {
  visible.value = window.scrollY > window.innerHeight * 0.6
}

onMounted(() => {
  updateVisibility()
  window.addEventListener('scroll', updateVisibility, { passive: true })
})

onBeforeUnmount(() => {
  window.removeEventListener('scroll', updateVisibility)
})

const whereHref = computed(() => (route.path === '/' ? '#ce-soir' : '/nous-trouver'))
</script>

<template>
  <div
    :inert="!visible || undefined"
    class="fixed inset-x-0 bottom-0 z-30 flex gap-2 border-t border-prod-primary/15 bg-prod-base-100/90 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] font-inter backdrop-blur transition-transform duration-300 md:hidden"
    :class="!visible && 'pointer-events-none translate-y-full'"
    :aria-hidden="!visible"
  >
    <SiteProdActionButton
      v-if="!closure"
      :href="contact.phoneHref"
      variant="primary"
      icon="i-lucide-phone"
      track="call_clicked"
      placement="barre-mobile"
      compact
      class="max-w-none flex-1"
    >
      {{ t('nav.call') }}
      <br>
      <span class="whitespace-nowrap tabular-nums">{{ contact.phone }}</span>
    </SiteProdActionButton>
    <SiteProdActionButton
      :href="whereHref"
      variant="secondary"
      icon="i-lucide-map-pin"
      track="home_where_clicked"
      placement="barre-mobile"
      compact
      class="max-w-none flex-1"
    >
      <span class="block text-balance">{{ closure ? t('nav.locations') : t('nav.whereTonight') }}</span>
    </SiteProdActionButton>
  </div>
</template>
