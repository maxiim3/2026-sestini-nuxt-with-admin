<script setup lang="ts">
import { formatLegalPublisher } from '~~/shared/domain/legal'

definePageMeta({
  i18n: { paths: { fr: '/mentions-legales', en: '/legal-notice', es: '/aviso-legal', it: '/note-legali' } },
})
const { t } = useI18n()
const brand = useBrand()
const contact = useContact()

const publisher = computed(() => formatLegalPublisher({
  brandName: brand.value.name,
  company: contact.value.company,
  siret: contact.value.siret,
  address: contact.value.address,
}))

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
            Éditeur
          </h2>
          <p>{{ publisher.summary }}</p>
          <p
            v-if="phone || email"
            class="mt-1"
          >
            <template v-if="phone">
              Téléphone :
              <a
                :href="contact.phoneHref"
                class="font-medium text-coconut-200 underline underline-offset-4 hover:text-coconut-100"
              >{{ phone }}</a>.
            </template>
            <template v-if="phone && email">
              {{ ' ' }}
            </template>
            <template v-if="email">
              E-mail :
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
            Siège social : {{ publisher.address }}.
          </p>
        </section>

        <section>
          <h2 class="mb-2 font-cinzel text-sm font-semibold uppercase tracking-widest text-coconut-200">
            Hébergement
          </h2>
          <p>Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, États-Unis.</p>
        </section>

        <section>
          <h2 class="mb-2 font-cinzel text-sm font-semibold uppercase tracking-widest text-coconut-200">
            Crédits
          </h2>
          <p>Design et développement : Maxime Tamburrini, Digital Solution Studio.</p>
        </section>

        <section>
          <h2 class="mb-2 font-cinzel text-sm font-semibold uppercase tracking-widest text-coconut-200">
            Données personnelles
          </h2>
          <p>Ce site ne dépose aucun cookie publicitaire. La mesure d'audience (PostHog) fonctionne sans cookie et sans identifiant persistant.</p>
        </section>
      </div>
    </div>
  </div>
</template>
