<script setup lang="ts">
type PreferredCity = 'pignan' | 'vic-la-gardiole' | 'villeneuve-les-maguelone'
type SubmitState = 'idle' | 'loading' | 'subscribed' | 'reactivated' | 'already_subscribed' | 'error'

const { t } = useI18n()

const villages: { value: PreferredCity, label: string }[] = [
  { value: 'pignan', label: 'Pignan' },
  { value: 'vic-la-gardiole', label: 'Vic-la-Gardiole' },
  { value: 'villeneuve-les-maguelone', label: 'Villeneuve-lès-Maguelone' },
]

const email = ref('')
const preferredCity = ref<PreferredCity | null>(null)
const website = ref('')
const status = ref<SubmitState>('idle')
const errorMessage = ref('')
const trackSuccessEl = ref<HTMLSpanElement | null>(null)

function toggleVillage(value: PreferredCity) {
  preferredCity.value = preferredCity.value === value ? null : value
}

async function onSubmit() {
  const cleanEmail = email.value.trim()
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    status.value = 'error'
    errorMessage.value = t('neon.club.errorInvalid')
    return
  }

  status.value = 'loading'
  errorMessage.value = ''

  try {
    const res = await $fetch<{ ok: boolean, status: 'subscribed' | 'reactivated' | 'already_subscribed' }>('/api/public/subscribe', {
      method: 'POST',
      body: {
        email: cleanEmail,
        preferredCity: preferredCity.value,
        source: 'home_club',
        website: website.value,
      },
    })
    status.value = res.status
    if (res.status === 'subscribed' || res.status === 'reactivated') {
      email.value = ''
      await nextTick()
      trackSuccessEl.value?.click()
    }
  }
  catch (err: unknown) {
    status.value = 'error'
    const fetchErr = err as { data?: { statusMessage?: string }, statusMessage?: string }
    errorMessage.value = fetchErr?.data?.statusMessage || fetchErr?.statusMessage || t('neon.club.errorGeneric')
  }
}
</script>

<template>
  <section class="bg-neon-farine py-14 md:py-22">
    <div class="mx-auto max-w-[1200px] px-5 lg:px-10">
      <div class="relative overflow-hidden rounded-3xl border border-neon-four-line bg-neon-four px-6 py-9 text-neon-creme-dark shadow-[0_28px_60px_-34px_rgb(20_17_15/.65)] sm:px-9 md:px-12 md:py-13">
        <!-- Halo chaud discret -->
        <div
          class="pointer-events-none absolute -right-16 -top-20 size-72 rounded-full bg-neon-braise/22 blur-3xl"
          aria-hidden="true"
        />
        <div
          class="pointer-events-none absolute -bottom-24 left-1/3 size-64 rounded-full bg-neon-ambre/12 blur-3xl"
          aria-hidden="true"
        />

        <div class="relative grid gap-8 lg:grid-cols-12 lg:items-center lg:gap-12">
          <!-- Promesse éditoriale -->
          <div class="lg:col-span-6">
            <p class="neon-kicker inline-flex items-center gap-2 text-neon-ambre">
              <UIcon
                name="i-lucide-mail-open"
                class="size-3.5"
              />
              <span>{{ t('neon.club.kicker') }}</span>
            </p>
            <h2 class="neon-heading mt-3 text-[clamp(1.9rem,4.6vw,3rem)] font-semibold leading-[1.04] tracking-[-0.02em] text-neon-creme-dark">
              {{ t('neon.club.title') }}
            </h2>
            <p class="mt-3.5 max-w-[46ch] text-[15px] leading-relaxed text-neon-brume md:text-base">
              {{ t('neon.club.lead') }}
            </p>
          </div>

          <!-- Formulaire inline -->
          <div class="lg:col-span-6">
            <form
              class="space-y-4"
              novalidate
              @submit.prevent="onSubmit"
            >
              <!-- Sélection 1 tap du village habituel -->
              <fieldset>
                <legend class="text-xs font-semibold uppercase tracking-wider text-neon-brume">
                  {{ t('neon.club.villageLabel') }}
                </legend>
                <div class="mt-2.5 flex flex-wrap gap-2">
                  <button
                    v-for="village in villages"
                    :key="village.value"
                    type="button"
                    :aria-pressed="preferredCity === village.value"
                    class="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neon-ambre sm:text-[13px]"
                    :class="preferredCity === village.value
                      ? 'border-neon-ambre bg-neon-ambre/20 text-neon-creme-dark'
                      : 'border-neon-four-line bg-neon-four-soft text-neon-brume hover:border-neon-creme-dark/35 hover:text-neon-creme-dark'"
                    @click="toggleVillage(village.value)"
                  >
                    <UIcon
                      :name="preferredCity === village.value ? 'i-lucide-check' : 'i-lucide-map-pin'"
                      class="size-3.5"
                      :class="preferredCity === village.value ? 'text-neon-ambre' : 'text-neon-brume'"
                    />
                    <span>{{ village.label }}</span>
                  </button>
                </div>
              </fieldset>

              <!-- Champ honeypot anti-bot caché -->
              <div
                class="sr-only"
                aria-hidden="true"
              >
                <label for="neon-club-website">Website</label>
                <input
                  id="neon-club-website"
                  v-model="website"
                  type="text"
                  name="website"
                  tabindex="-1"
                  autocomplete="off"
                >
              </div>

              <!-- Champ email + bouton submit -->
              <div class="flex flex-col gap-2.5 sm:flex-row">
                <label
                  for="neon-club-email"
                  class="sr-only"
                >
                  {{ t('neon.club.emailLabel') }}
                </label>
                <input
                  id="neon-club-email"
                  v-model="email"
                  type="email"
                  required
                  autocomplete="email"
                  inputmode="email"
                  :placeholder="t('neon.club.emailPlaceholder')"
                  :disabled="status === 'loading'"
                  class="h-12.5 min-w-0 flex-1 rounded-full border border-neon-four-line bg-neon-four-soft px-5 text-[15px] text-neon-creme-dark placeholder:text-neon-brume/70 focus:border-neon-ambre focus:outline-none disabled:opacity-60"
                >
                <button
                  type="submit"
                  :disabled="status === 'loading'"
                  class="neon-btn-braise shrink-0 disabled:cursor-not-allowed disabled:opacity-70"
                >
                  <UIcon
                    :name="status === 'loading' ? 'i-lucide-loader-circle' : 'i-lucide-flame'"
                    class="size-4 shrink-0"
                    :class="status === 'loading' && 'animate-spin'"
                  />
                  <span>{{ status === 'loading' ? t('neon.club.submitting') : t('neon.club.submit') }}</span>
                </button>
                <span
                  ref="trackSuccessEl"
                  class="sr-only"
                  aria-hidden="true"
                  data-track="newsletter_subscribed"
                  :data-track-city="preferredCity ?? 'none'"
                />
              </div>

              <!-- Feedback d'état accessible -->
              <div
                aria-live="polite"
                class="min-h-6"
              >
                <p
                  v-if="status === 'subscribed' || status === 'reactivated'"
                  class="flex items-start gap-2 rounded-xl border border-neon-basilic/45 bg-neon-basilic/18 px-3.5 py-2.5 text-sm text-neon-creme-dark"
                >
                  <UIcon
                    name="i-lucide-check-circle-2"
                    class="mt-0.5 size-4 shrink-0 text-[#5dd68a]"
                  />
                  <span>{{ status === 'reactivated' ? t('neon.club.reactivated') : t('neon.club.success') }}</span>
                </p>
                <p
                  v-else-if="status === 'already_subscribed'"
                  class="flex items-start gap-2 rounded-xl border border-neon-ambre/45 bg-neon-ambre/15 px-3.5 py-2.5 text-sm text-neon-creme-dark"
                >
                  <UIcon
                    name="i-lucide-info"
                    class="mt-0.5 size-4 shrink-0 text-neon-ambre"
                  />
                  <span>{{ t('neon.club.already') }}</span>
                </p>
                <p
                  v-else-if="status === 'error'"
                  class="flex items-start gap-2 rounded-xl border border-neon-braise/60 bg-neon-braise/20 px-3.5 py-2.5 text-sm text-neon-creme-dark"
                >
                  <UIcon
                    name="i-lucide-alert-circle"
                    class="mt-0.5 size-4 shrink-0 text-[#ff8b70]"
                  />
                  <span>{{ errorMessage }}</span>
                </p>
                <p
                  v-else
                  class="text-xs leading-relaxed text-neon-brume"
                >
                  {{ t('neon.club.reassurance') }}
                </p>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
