<script setup lang="ts">
const props = withDefaults(defineProps<{
  smallIcon?: boolean
  phoneSize?: '2xs' | 'xs' | 'sm'
  dark?: boolean
  source?: string
}>(), {
  smallIcon: false,
  phoneSize: 'xs',
  dark: false,
  source: 'header',
})

const { t } = useI18n()
const { brand, contact } = useSiteSettings()
const closure = useClosure()

const phoneSizeClass = computed(() => {
  if (props.phoneSize === '2xs') return 'text-[11px]'
  if (props.phoneSize === 'sm') return 'text-sm'
  return 'text-xs'
})
</script>

<template>
  <section class="hidden flex-col items-center justify-center gap-0.5 sm:flex">
    <div
      v-if="contact.facebook || contact.instagram"
      class="flex w-full items-center justify-center gap-2.5"
    >
      <a
        v-if="contact.facebook"
        :href="contact.facebook"
        target="_blank"
        rel="noopener noreferrer"
        :aria-label="`Facebook ${brand.name}`"
        class="group transition duration-150 hover:scale-105"
      >
        <UIcon
          name="i-simple-icons-facebook"
          class="transition-colors group-hover:text-prod-accent"
          :class="[
            smallIcon ? 'size-6' : 'size-7',
            dark ? 'text-prod-primary-content' : 'text-prod-primary',
          ]"
        />
      </a>
      <a
        v-if="contact.instagram"
        :href="contact.instagram"
        target="_blank"
        rel="noopener noreferrer"
        :aria-label="`Instagram ${brand.name}`"
        class="group transition duration-150 hover:scale-105"
      >
        <UIcon
          name="i-simple-icons-instagram"
          class="transition-colors group-hover:text-prod-accent"
          :class="[
            smallIcon ? 'size-6' : 'size-7',
            dark ? 'text-prod-primary-content' : 'text-prod-primary',
          ]"
        />
      </a>
    </div>
    <a
      v-if="!closure"
      :href="contact.phoneHref"
      :aria-label="t('nav.callBrand', { brand: brand.name, phone: contact.phone })"
      class="-my-1 inline-flex min-h-6 items-center font-bold tabular-nums transition duration-150 hover:scale-105 hover:text-prod-accent"
      :class="[phoneSizeClass, dark ? 'text-prod-primary-content' : 'text-prod-primary']"
      data-track="call_clicked"
      :data-track-source="source"
    >
      {{ contact.phone }}
    </a>
  </section>
</template>
