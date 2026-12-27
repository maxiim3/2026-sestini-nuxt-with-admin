<script setup lang="ts">
const { t } = useI18n()
const { brand } = useSiteSettings()
const site = useSiteConfig()
const supported = ref(false)

onMounted(() => {
  supported.value = typeof window !== 'undefined'
    && window.location.protocol === 'https:'
    && typeof navigator !== 'undefined'
    && typeof navigator.canShare === 'function'
})

async function share() {
  if (!supported.value) return
  try {
    const shareUrl = `${site.url.replace(/\/+$/, '')}/`
    await navigator.share({
      url: shareUrl,
      title: `${brand.value.name}, ${brand.value.tagline}.`,
      text: t('footer.shareText'),
    })
  }
  catch { /* partage annulé */ }
}
</script>

<template>
  <div
    v-if="supported"
    class="flex w-full items-center justify-center bg-prod-base-100 pt-4"
  >
    <button
      type="button"
      class="inline-flex items-center gap-x-2 rounded-lg bg-prod-primary px-3.5 py-2.5 text-center text-xs font-medium text-prod-primary-content opacity-70 transition hover:opacity-100 sm:text-sm"
      data-track="site_shared"
      @click="share"
    >
      <UIcon
        name="i-lucide-send"
        class="size-4"
      />
      {{ t('footer.share') }}
    </button>
  </div>
</template>
