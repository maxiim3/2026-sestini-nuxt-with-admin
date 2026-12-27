<script setup lang="ts">
const { t } = useI18n()
const { contact } = useSiteSettings()
const closure = useClosure()

const steps = [
  { key: 'choose', icon: 'i-lucide-utensils' },
  { key: 'order', icon: 'i-lucide-phone' },
  { key: 'collect', icon: 'i-lucide-map-pin' },
]
</script>

<template>
  <section
    aria-labelledby="commander-title"
    class="bg-prod-base-100 px-4 py-16 text-prod-primary md:py-24"
  >
    <div class="mx-auto flex max-w-4xl flex-col items-center gap-8 text-center">
      <SiteProdSectionTitle id="commander-title">
        {{ t('home.steps.title') }}
      </SiteProdSectionTitle>

      <ol class="grid w-full gap-4 md:grid-cols-3">
        <li
          v-for="(step, index) in steps"
          :key="step.key"
          class="prod-fade-up flex flex-col items-center gap-3 rounded-lg border border-prod-primary p-6 text-center"
          :style="{ animationDelay: `${index * 80}ms` }"
        >
          <span
            aria-hidden="true"
            class="grid size-11 place-items-center rounded-full bg-prod-primary text-prod-primary-content"
          >
            <UIcon
              :name="step.icon"
              class="size-6"
            />
          </span>
          <h3 class="font-cinzel text-base font-semibold uppercase md:text-lg">
            {{ index + 1 }}. {{ t(`home.steps.${step.key}.title`) }}
          </h3>
          <p class="text-sm md:text-base">
            {{ t(`home.steps.${step.key}.text`) }}
          </p>
        </li>
      </ol>

      <div class="flex w-full flex-col items-center justify-center gap-3 md:w-auto md:flex-row">
        <SiteProdActionButton
          v-if="!closure"
          :href="contact.phoneHref"
          variant="primary"
          icon="i-lucide-phone"
          track="call_clicked"
          placement="comment-commander"
        >
          {{ t('nav.call') }}
          <br>
          {{ contact.phone }}
        </SiteProdActionButton>

        <SiteProdActionButton
          href="/la-carte"
          variant="secondary"
          icon="i-lucide-utensils"
          track="home_menu_clicked"
          placement="comment-commander"
        >
          {{ t('nav.seeMenu.top') }}
          <br>
          {{ t('nav.seeMenu.bottom') }}
        </SiteProdActionButton>
      </div>
    </div>
  </section>
</template>
