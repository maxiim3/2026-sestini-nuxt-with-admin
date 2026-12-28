<script setup lang="ts">
/** Aperçu fidèle de la modale de bienvenue du site public (WelcomeModal) */
const props = defineProps<{
  title: string
  body: string
  imageUrl?: string | null
  ctas: { label: string, href: string, variant?: 'primary' | 'secondary' }[]
}>()

const { contact } = useSiteSettings()

const paragraphs = computed(() =>
  props.body
    .split(/\n\s*\n/)
    .map(p => p.replace(/\*\*|__|\*|_/g, '').trim())
    .filter(Boolean),
)
</script>

<template>
  <div class="w-full overflow-hidden rounded-xl bg-[#0e1011]/85 p-4 ring-1 ring-stone-300">
    <div class="mx-auto flex flex-col items-center justify-between gap-4 rounded-2xl bg-[#fcf7ee] p-5 text-center text-[#0e1011] shadow-xl ring-2 ring-[#fcf7ee] ring-offset-2 ring-offset-[#62492b]">
      <div class="flex w-full items-center justify-between text-xs opacity-70">
        <span class="font-semibold">{{ contact.phone }}</span>
        <span class="inline-flex items-center gap-1.5">
          <span>Fermer</span>
          <span class="grid size-6 place-items-center rounded border border-[#383f41]/30">
            <UIcon
              name="i-lucide-x"
              class="size-3.5"
            />
          </span>
        </span>
      </div>

      <article class="flex w-full flex-col items-center gap-2 rounded-xl border-4 border-double border-[#3f474b]/40 p-4">
        <h3 class="font-cinzel text-base font-bold uppercase text-[#62492b] underline underline-offset-4">
          {{ title || 'Titre du message' }}
        </h3>
        <p
          v-for="(paragraph, i) in paragraphs"
          :key="i"
          class="text-xs leading-relaxed text-[#0e1011]/90"
        >
          {{ paragraph }}
        </p>
        <p
          v-if="!paragraphs.length"
          class="text-xs italic text-stone-500"
        >
          Le texte de votre message apparaîtra ici.
        </p>
        <img
          v-if="imageUrl"
          :src="imageUrl"
          :alt="title || 'Aperçu'"
          class="mt-1 max-h-28 rounded-lg object-cover shadow"
        >
      </article>

      <div
        v-if="ctas.length"
        class="flex flex-wrap items-center justify-center gap-2"
      >
        <span
          v-for="(cta, i) in ctas"
          :key="i"
          class="rounded-full px-4 py-1.5 text-[11px] font-semibold uppercase tracking-wide"
          :class="cta.variant === 'secondary' ? 'border border-black bg-[#fcf7ee] text-[#0e1011]' : 'bg-[#62492b] text-[#fcf7ee]'"
        >
          {{ cta.label || 'Bouton' }}
        </span>
      </div>
    </div>
  </div>
</template>
