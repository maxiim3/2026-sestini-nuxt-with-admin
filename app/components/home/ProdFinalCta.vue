<script setup lang="ts">
const { locale, t } = useI18n()
const { contact } = useSiteSettings()
const closure = useClosure()

const email = ref('')
const honey = ref('')
const status = ref<'idle' | 'loading' | 'success' | 'error'>('idle')
const errorMessage = ref('')

async function subscribe() {
  if (!email.value.trim() || status.value === 'loading') return
  status.value = 'loading'
  errorMessage.value = ''
  try {
    await $fetch('/api/public/subscribe', {
      method: 'POST',
      body: {
        email: email.value.trim(),
        website: honey.value,
        source: 'prod-home',
        locale: locale.value,
      },
    })
    status.value = 'success'
    email.value = ''
  }
  catch {
    status.value = 'error'
    errorMessage.value = t('newsletter.error')
  }
}
</script>

<template>
  <section
    aria-labelledby="envie-title"
    class="bg-prod-primary px-4 py-16 text-prod-primary-content md:py-24"
  >
    <div class="mx-auto flex max-w-4xl flex-col items-center gap-8 text-center">
      <SiteProdSectionTitle
        id="envie-title"
        light
      >
        {{ closure ? t('home.cta.closedTitle') : t('home.cta.title') }}
      </SiteProdSectionTitle>

      <p
        v-if="!closure"
        class="mx-4 text-center text-base md:text-lg"
      >
        {{ t('home.cta.text') }}
      </p>

      <div class="flex w-full flex-col items-center justify-center gap-3 md:w-auto md:flex-row">
        <SiteProdActionButton
          v-if="!closure"
          :href="contact.phoneHref"
          variant="primary"
          icon="i-lucide-phone"
          track="call_clicked"
          placement="pied-de-page-accueil"
        >
          {{ t('nav.call') }}
          <br>
          {{ contact.phone }}
        </SiteProdActionButton>

        <SiteProdActionButton
          href="/nous-trouver"
          variant="secondary"
          icon="i-lucide-map-pin"
          track="home_where_clicked"
          placement="pied-de-page-accueil"
        >
          {{ t('nav.where.top') }}
          <br>
          {{ t('nav.where.bottom') }}
        </SiteProdActionButton>
      </div>

      <!-- Collecte discrète d'e-mails pour informer les clients des nouveautés et de la passation -->
      <div class="mt-4 w-full max-w-md rounded-xl border border-prod-base-300/35 bg-white/60 p-5 text-left shadow-sm">
        <p class="font-cinzel text-xs font-semibold uppercase tracking-wide text-prod-accent">
          {{ t('newsletter.title') }}
        </p>
        <p class="mt-1 text-xs text-prod-primary-content/80 sm:text-sm">
          {{ t('newsletter.text') }}
        </p>

        <form
          class="mt-3 flex flex-col gap-2 sm:flex-row"
          @submit.prevent="subscribe"
        >
          <input
            v-model="honey"
            type="text"
            name="website"
            tabindex="-1"
            autocomplete="off"
            aria-hidden="true"
            class="hidden"
          >
          <label
            for="prod-newsletter-email"
            class="sr-only"
          >{{ t('newsletter.label') }}</label>
          <input
            id="prod-newsletter-email"
            v-model="email"
            type="email"
            required
            :placeholder="t('newsletter.placeholder')"
            :aria-invalid="status === 'error' || undefined"
            :aria-describedby="status === 'error' ? 'prod-newsletter-error' : undefined"
            class="min-h-[42px] flex-1 rounded-full border border-prod-base-300/40 bg-prod-primary px-4 py-2 text-sm text-prod-primary-content placeholder:text-prod-base-300 focus:border-prod-accent"
          >
          <button
            type="submit"
            :disabled="status === 'loading'"
            class="min-h-[42px] rounded-full bg-prod-base-100 px-5 py-2 text-xs font-semibold uppercase tracking-wide text-prod-primary transition hover:opacity-90 disabled:opacity-50"
          >
            {{ status === 'loading' ? t('newsletter.sending') : t('newsletter.submit') }}
          </button>
        </form>

        <div role="status">
          <p
            v-if="status === 'success'"
            class="mt-2 text-xs font-medium text-prod-secondary"
          >
            {{ t('newsletter.success') }}
          </p>
        </div>
        <p
          v-if="status === 'error'"
          id="prod-newsletter-error"
          role="alert"
          class="mt-2 text-xs font-medium text-red-700"
        >
          {{ errorMessage }}
        </p>
      </div>
    </div>
  </section>
</template>
