<script setup lang="ts">
definePageMeta({
  i18n: { paths: { fr: '/mentions-legales', en: '/legal-notice', es: '/aviso-legal', it: '/note-legali' } },
})
const { t } = useI18n()
const contact = useContact()
useSeoMeta({ title: () => `${t('legal.title')} · Sestini Pizza`, robots: 'noindex' })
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
          <p>
            Sestini Pizza, camion pizza au feu de bois<template v-if="contact.company">
              — {{ contact.company }}
            </template><template v-if="contact.siret">
              (SIRET : {{ contact.siret }})
            </template>. Téléphone :
            <a
              :href="contact.phoneHref"
              class="font-medium text-coconut-200 underline underline-offset-4 hover:text-coconut-100"
            >{{ contact.phone }}</a>.
            E-mail :
            <a
              :href="`mailto:${contact.email}`"
              class="font-medium text-coconut-200 underline underline-offset-4 hover:text-coconut-100"
            >{{ contact.email }}</a>.
          </p>
          <p
            v-if="contact.address"
            class="mt-1 text-sm text-prod-primary/80"
          >
            Siège social : {{ contact.address }}.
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
