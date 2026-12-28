<script setup lang="ts">
import type { Locale } from '~~/shared/domain/constants'
import { formatLegalPublisher } from '~~/shared/domain/legal'

definePageMeta({
  i18n: { paths: { fr: '/mentions-legales', en: '/legal-notice', es: '/aviso-legal', it: '/note-legali' } },
})
const { t, locale } = useI18n()
const { brand, contact } = useSiteSettings()

const publisher = computed(() => formatLegalPublisher({
  brandName: brand.value.name,
  company: contact.value.company,
  siret: contact.value.siret,
  address: contact.value.address,
}, locale.value as Locale))

const phone = computed(() => contact.value.phone.trim())
const email = computed(() => contact.value.email.trim())

useSeoMeta({ title: () => `${t('legal.title')} · ${brand.value.name}`, robots: 'noindex' })
</script>

<template>
  <div class="min-h-screen bg-prod-base-100 px-5 pb-24 pt-24 font-inter text-prod-primary md:pt-32">
    <div class="mx-auto max-w-3xl">
      <SiteProdSectionTitle as="h1">
        {{ t('legal.title') }}
      </SiteProdSectionTitle>

      <div class="mt-10 space-y-8 leading-relaxed text-prod-primary/90">
        <section>
          <h2 class="mb-2 font-cinzel text-sm font-semibold uppercase tracking-widest text-coconut-200">
            {{ t('legal.publisher') }}
          </h2>
          <p>{{ publisher.summary }}</p>
          <p
            v-if="phone || email"
            class="mt-1"
          >
            <template v-if="phone">
              {{ t('legal.phone') }}
              <a
                :href="contact.phoneHref"
                class="font-medium text-coconut-200 underline underline-offset-4 hover:text-coconut-100"
              >{{ phone }}</a>.
            </template>
            <template v-if="phone && email">
              {{ ' ' }}
            </template>
            <template v-if="email">
              {{ t('legal.email') }}
              <a
                :href="`mailto:${email}`"
                class="font-medium text-coconut-200 underline underline-offset-4 hover:text-coconut-100"
              >{{ email }}</a>.
            </template>
          </p>
          <p
            v-if="publisher.address"
            class="mt-1 text-sm text-prod-primary/80"
          >
            {{ t('legal.address', { address: publisher.address }) }}
          </p>
        </section>

        <section>
          <h2 class="mb-2 font-cinzel text-sm font-semibold uppercase tracking-widest text-coconut-200">
            {{ t('legal.hosting') }}
          </h2>
          <p>{{ t('legal.host') }}</p>
        </section>

        <section>
          <h2 class="mb-2 font-cinzel text-sm font-semibold uppercase tracking-widest text-coconut-200">
            {{ t('legal.credits') }}
          </h2>
          <p>{{ t('legal.creditsText') }}</p>
        </section>

        <section>
          <h2 class="mb-2 font-cinzel text-sm font-semibold uppercase tracking-widest text-coconut-200">
            {{ t('legal.privacy') }}
          </h2>
          <p>{{ t('legal.privacyText') }}</p>
        </section>
      </div>
    </div>
  </div>
</template>
