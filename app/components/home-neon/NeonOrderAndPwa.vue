<script setup lang="ts">
defineProps<{
  phone: string
  phoneHref: string
}>()

const { t } = useI18n()
const localePath = useLocalePath()
const { $pwa } = useNuxtApp()

const installing = ref(false)

async function installApp() {
  if (!$pwa?.showInstallPrompt) return
  installing.value = true
  try {
    await $pwa.install()
  }
  finally {
    installing.value = false
  }
}
</script>

<template>
  <section class="border-t border-neon-bordure bg-neon-pierre py-16 md:py-24">
    <div class="mx-auto max-w-[1200px] px-5 lg:px-10">
      <!-- En-tête Commander en 3 gestes -->
      <div class="max-w-[600px]">
        <p class="neon-kicker text-neon-braise">
          {{ t('neon.order.kicker') }}
        </p>
        <h2 class="neon-heading mt-2 text-[clamp(2rem,5vw,3.25rem)] font-semibold leading-[1.03] tracking-[-0.02em] text-neon-encre">
          {{ t('neon.order.title') }}
        </h2>
        <p class="mt-2.5 text-[15px] leading-relaxed text-neon-cendre">
          {{ t('neon.order.subtitle') }}
        </p>
      </div>

      <!-- 3 gestes -->
      <ol class="mt-8 grid gap-4 md:grid-cols-3">
        <!-- Geste 1 -->
        <li class="flex flex-col justify-between rounded-2xl border border-neon-bordure bg-neon-farine p-6">
          <div>
            <div class="flex items-center justify-between">
              <span class="neon-heading text-4xl font-semibold leading-none text-neon-braise tabular-nums">01</span>
              <UIcon
                name="i-lucide-utensils"
                class="size-5 text-neon-cendre"
              />
            </div>
            <h3 class="neon-heading mt-4 text-2xl font-semibold leading-snug text-neon-encre">
              {{ t('neon.order.step1Title') }}
            </h3>
            <p class="mt-2 text-[14.5px] leading-relaxed text-neon-cendre">
              {{ t('neon.order.step1Text') }}
            </p>
          </div>
          <NuxtLink
            :to="localePath('la-carte')"
            class="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-neon-encre underline decoration-neon-bordure underline-offset-4 transition hover:text-neon-braise hover:decoration-neon-braise"
          >
            <span>{{ t('neon.order.step1Link') }}</span>
            <UIcon
              name="i-lucide-arrow-right"
              class="size-4"
            />
          </NuxtLink>
        </li>

        <!-- Geste 2 -->
        <li class="flex flex-col justify-between rounded-2xl border border-neon-bordure bg-neon-farine p-6">
          <div>
            <div class="flex items-center justify-between">
              <span class="neon-heading text-4xl font-semibold leading-none text-neon-braise tabular-nums">02</span>
              <UIcon
                name="i-lucide-phone-call"
                class="size-5 text-neon-cendre"
              />
            </div>
            <h3 class="neon-heading mt-4 text-2xl font-semibold leading-snug text-neon-encre">
              {{ t('neon.order.step2Title') }}
            </h3>
            <i18n-t
              keypath="neon.order.step2Text"
              tag="p"
              class="mt-2 text-[14.5px] leading-relaxed text-neon-cendre"
              scope="global"
            >
              <template #phone>
                <a
                  :href="phoneHref"
                  class="font-semibold text-neon-encre underline decoration-neon-braise underline-offset-3 tabular-nums hover:text-neon-braise"
                  data-track="call_clicked"
                  data-track-placement="order-steps"
                >{{ phone }}</a>
              </template>
            </i18n-t>
          </div>
          <div class="mt-5">
            <a
              :href="phoneHref"
              class="neon-btn-braise w-full text-sm sm:w-auto"
              data-track="call_clicked"
              data-track-placement="order-steps"
            >
              <UIcon
                name="i-lucide-phone"
                class="size-4 shrink-0"
              />
              <span class="tabular-nums">{{ phone }}</span>
            </a>
          </div>
        </li>

        <!-- Geste 3 -->
        <li class="flex flex-col justify-between rounded-2xl border border-neon-bordure bg-neon-farine p-6">
          <div>
            <div class="flex items-center justify-between">
              <span class="neon-heading text-4xl font-semibold leading-none text-neon-braise tabular-nums">03</span>
              <UIcon
                name="i-lucide-credit-card"
                class="size-5 text-neon-cendre"
              />
            </div>
            <h3 class="neon-heading mt-4 text-2xl font-semibold leading-snug text-neon-encre">
              {{ t('neon.order.step3Title') }}
            </h3>
            <p class="mt-2 text-[14.5px] leading-relaxed text-neon-cendre">
              {{ t('neon.order.step3Text') }}
            </p>
          </div>
          <p class="mt-5 rounded-xl border border-neon-bordure bg-neon-pierre/70 px-3.5 py-2.5 text-xs font-medium text-neon-cendre">
            {{ t('neon.order.step3Note') }}
          </p>
        </li>
      </ol>

      <!-- Rappel emplacement du soir -->
      <div class="mt-5 flex flex-col gap-2 rounded-2xl border border-neon-bordure bg-neon-farine/80 px-5 py-4 text-sm sm:flex-row sm:items-center sm:justify-between">
        <p class="flex items-center gap-2.5 text-neon-encre">
          <UIcon
            name="i-lucide-map-pin"
            class="size-4 shrink-0 text-neon-braise"
          />
          <span>{{ t('neon.order.locationReminder') }}</span>
        </p>
        <NuxtLink
          :to="localePath('nous-trouver')"
          class="inline-flex items-center gap-1.5 font-semibold text-neon-braise transition hover:text-neon-braise-hover"
        >
          <span>{{ t('neon.order.locationLink') }}</span>
          <UIcon
            name="i-lucide-arrow-right"
            class="size-4"
          />
        </NuxtLink>
      </div>

      <!-- Encart discret PWA : Garder le camion dans votre poche -->
      <div class="mt-8 rounded-2xl border border-neon-bordure bg-neon-farine p-5 sm:p-6">
        <div class="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div class="flex items-start gap-4">
            <div class="grid size-11 shrink-0 place-items-center rounded-xl bg-neon-four text-neon-ambre">
              <UIcon
                name="i-lucide-smartphone"
                class="size-5"
              />
            </div>
            <div>
              <p class="neon-kicker text-neon-cendre">
                {{ t('neon.order.pwaKicker') }}
              </p>
              <h3 class="neon-heading mt-0.5 text-xl font-semibold text-neon-encre">
                {{ t('neon.order.pwaTitle') }}
              </h3>
              <p class="mt-1 max-w-[54ch] text-sm leading-relaxed text-neon-cendre">
                {{ t('neon.order.pwaText') }}
              </p>
            </div>
          </div>

          <div class="md:shrink-0">
            <ClientOnly>
              <div v-if="$pwa?.isPWAInstalled">
                <span class="inline-flex items-center gap-2 rounded-full border border-neon-basilic/35 bg-neon-basilic/12 px-4 py-2 text-xs font-semibold text-neon-basilic">
                  <UIcon
                    name="i-lucide-check-circle-2"
                    class="size-4"
                  />
                  <span>{{ t('neon.order.pwaInstalled') }}</span>
                </span>
              </div>

              <button
                v-else-if="$pwa?.showInstallPrompt"
                type="button"
                :disabled="installing"
                data-track="pwa_install_clicked"
                class="inline-flex items-center justify-center gap-2 rounded-full bg-neon-four px-5 py-3 text-sm font-semibold text-neon-farine transition hover:bg-neon-four-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neon-braise disabled:opacity-60"
                @click="installApp"
              >
                <UIcon
                  name="i-lucide-download"
                  class="size-4 text-neon-ambre"
                />
                <span>{{ t('neon.order.pwaInstallBtn') }}</span>
              </button>

              <div
                v-else
                class="space-y-1 rounded-xl border border-neon-bordure bg-neon-pierre/60 px-4 py-3 text-xs leading-relaxed text-neon-cendre md:max-w-[330px]"
              >
                <p>{{ t('neon.order.pwaTipIos') }}</p>
                <p>{{ t('neon.order.pwaTipAndroid') }}</p>
              </div>

              <template #fallback>
                <div class="space-y-1 rounded-xl border border-neon-bordure bg-neon-pierre/60 px-4 py-3 text-xs leading-relaxed text-neon-cendre md:max-w-[330px]">
                  <p>{{ t('neon.order.pwaTipIos') }}</p>
                  <p>{{ t('neon.order.pwaTipAndroid') }}</p>
                </div>
              </template>
            </ClientOnly>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
