<script setup lang="ts">
import { formatPrice } from '~~/shared/domain/money'

const { data } = useSite()
const { tr } = useLocalized()
const localePath = useLocalePath()
const route = useRoute()

const modal = computed(() => data.value?.modal ?? null)
const featured = computed(() => data.value?.featured ?? [])
const showFeatured = computed(() => featured.value.length > 0 && (!modal.value || modal.value.kind === 'featured'))
const hasContent = computed(() => showFeatured.value || Boolean(modal.value))
const isAnnouncement = computed(() => Boolean(modal.value && modal.value.kind !== 'featured'))
const isHome = computed(() => route.path === '/' || /^\/(en|es|it)\/?$/.test(route.path))
const shouldAutoOpen = computed(() => hasContent.value && (isAnnouncement.value || isHome.value))

const reopenSignal = useState<number>('welcome-modal-reopen', () => 0)

const storageKey = computed(() => {
  if (modal.value) return `sestini:notice:${modal.value.id}:${modal.value.updatedAt}`
  if (featured.value.length) return `sestini:notice:pdm:${featured.value.map(f => f.id).join('-')}`
  return ''
})

const open = ref(false)
const expandedId = ref<string | null>(null)
const closeBtn = useTemplateRef<HTMLButtonElement>('closeBtn')

watch(featured, (list) => {
  if (list[0] && !expandedId.value) expandedId.value = list[0].id
}, { immediate: true })

watch(open, (isOpen) => {
  if (typeof document !== 'undefined') {
    document.body.style.overflow = isOpen ? 'hidden' : ''
  }
  if (isOpen) nextTick(() => closeBtn.value?.focus())
})

watch(reopenSignal, () => {
  if (hasContent.value) open.value = true
})

onMounted(() => {
  if (!shouldAutoOpen.value || !storageKey.value) return
  try {
    open.value = !localStorage.getItem(storageKey.value)
  }
  catch {
    open.value = true
  }
})

function close() {
  open.value = false
  if (!storageKey.value) return
  try {
    localStorage.setItem(storageKey.value, '1')
  }
  catch { /* stockage indisponible */ }
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && open.value) close()
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  if (typeof document !== 'undefined') document.body.style.overflow = ''
})

const bodyParagraphs = computed(() => {
  if (!modal.value) return []
  return tr(modal.value, 'body')
    .split(/\n\s*\n/)
    .map(p => p.replace(/\*\*|__|\*|_/g, '').trim())
    .filter(Boolean)
})
</script>

<template>
  <Teleport to="body">
    <Transition name="prod-modal">
      <div
        v-if="hasContent && open"
        role="dialog"
        aria-modal="true"
        aria-labelledby="welcome-modal-title"
        aria-describedby="welcome-modal-description"
        class="fixed inset-0 z-50 h-screen w-screen overflow-auto bg-prod-base-100/65 font-inter backdrop-blur-xl before:pointer-events-none before:absolute before:inset-0 before:bg-[radial-gradient(circle_at_20%_20%,rgba(185,111,14,0.22),transparent_30%),radial-gradient(circle_at_80%_85%,rgba(98,73,43,0.18),transparent_35%)]"
        @click.self="close"
      >
        <section class="relative mx-auto my-4 flex min-h-[92vh] w-[92%] max-w-4xl flex-col items-center justify-between overflow-hidden rounded-lg bg-prod-primary/[0.97] px-3 py-4 text-sm text-prod-base-100 shadow-[0_20px_60px_-25px_rgba(0,0,0,0.75)] ring-2 ring-prod-primary ring-offset-2 ring-offset-prod-accent xs:w-[85%] xs:rounded-xl sm:space-y-6 sm:rounded-3xl sm:p-7 sm:text-base md:my-8">
          <span
            aria-hidden="true"
            class="pointer-events-none absolute inset-0 opacity-70 [background-image:linear-gradient(120deg,rgba(255,255,255,0.08)_0%,transparent_30%,rgba(255,255,255,0.04)_60%,transparent_100%)]"
          />

          <!-- En-tête modale -->
          <header class="relative z-10 flex w-full items-center justify-between">
            <SiteSocialLinks
              dark
              phone-size="xs"
              source="modale"
              class="opacity-75 transition hover:opacity-100"
            />
            <button
              ref="closeBtn"
              type="button"
              aria-label="Fermer le message"
              class="ml-auto flex items-center gap-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-prod-warning hover:underline"
              @click="close"
            >
              <span class="hidden font-inter text-sm md:block">Fermer</span>
              <span class="grid size-9 place-items-center rounded border border-prod-base-200/30 bg-prod-base-100/10 text-prod-base-200 transition hover:bg-prod-base-100/20 hover:text-prod-accent">
                <UIcon
                  name="i-lucide-x"
                  class="size-5"
                />
              </span>
            </button>
          </header>

          <!-- Corps modale : Pizza du moment OU message programmé -->
          <div class="relative z-10 flex w-full flex-1 flex-col items-center justify-center gap-4 text-center sm:gap-6">
            <template v-if="showFeatured">
              <h2
                id="welcome-modal-title"
                class="text-balance text-center font-cinzel text-lg font-bold md:text-xl lg:text-2xl"
              >
                {{ featured.length > 1 ? 'Nos pizzas du moment' : 'Notre Pizza du moment' }}
              </h2>

              <article
                id="welcome-modal-description"
                class="w-full max-w-[660px] space-y-4 px-2 text-left"
              >
                <div
                  v-for="item in featured"
                  :key="item.id"
                  class="rounded-xl border border-prod-base-200/20 bg-white/40 p-4"
                >
                  <button
                    type="button"
                    class="flex w-full items-center justify-between gap-2 text-left"
                    @click="expandedId = expandedId === item.id ? null : item.id"
                  >
                    <h3 class="font-cinzel text-lg font-bold lg:text-xl">
                      {{ tr(item.pizza, 'name') }}
                      <span class="pl-3 font-cinzel-deco text-sm font-medium opacity-80 lg:text-lg">
                        {{ formatPrice(item.pizza.priceCents) }}
                      </span>
                    </h3>
                    <UIcon
                      name="i-lucide-chevron-down"
                      class="size-5 shrink-0 transition-transform"
                      :class="expandedId === item.id && 'rotate-180'"
                    />
                  </button>

                  <div
                    v-if="expandedId === item.id"
                    class="mt-3 space-y-2 text-center font-inter sm:text-left"
                  >
                    <p>Base {{ tr(item.pizza, 'baseLabel') }}</p>
                    <div v-if="item.pizza.avant.length">
                      <h4 class="font-cinzel text-sm font-semibold md:text-base">
                        Ingrédients cuits
                      </h4>
                      <p>{{ item.pizza.avant.map(i => tr(i, 'name')).join(', ') }}.</p>
                    </div>
                    <div v-if="item.pizza.apres.length">
                      <h4 class="font-cinzel text-sm font-semibold md:text-base">
                        Ingrédients après cuisson
                      </h4>
                      <p>{{ item.pizza.apres.map(i => tr(i, 'name')).join(', ') }}.</p>
                    </div>
                    <div
                      v-if="item.pizza.imageUrl"
                      class="mx-auto mt-4 aspect-video w-2/3 max-w-md overflow-hidden rounded-t-full bg-prod-primary/50 sm:mx-0 lg:h-40"
                    >
                      <img
                        :src="item.pizza.imageUrl"
                        :alt="item.pizza.imageAlt || `Photo de ${tr(item.pizza, 'name')}`"
                        class="size-full object-cover object-top"
                      >
                    </div>
                  </div>
                </div>
              </article>
            </template>

            <template v-else-if="modal">
              <article
                id="welcome-modal-description"
                class="flex w-full max-w-2xl flex-col items-center justify-center gap-3 rounded-2xl border-8 border-double border-prod-base-300/50 p-6 text-center md:p-10"
              >
                <h2
                  id="welcome-modal-title"
                  class="font-cinzel text-lg font-bold uppercase text-prod-accent underline underline-offset-4 md:text-2xl"
                >
                  {{ tr(modal, 'title') }}
                </h2>
                <p
                  v-for="(paragraph, i) in bodyParagraphs"
                  :key="i"
                  class="text-base md:text-lg"
                >
                  {{ paragraph }}
                </p>
                <img
                  v-if="modal.imageUrl"
                  :src="modal.imageUrl"
                  :alt="tr(modal, 'title')"
                  class="mt-2 max-h-60 rounded-lg object-cover shadow-md"
                >
              </article>
            </template>

            <!-- Boutons d'action modale -->
            <div
              v-if="!showFeatured && modal?.ctas?.length"
              class="mt-2 flex w-full max-w-2xl flex-col items-center justify-center gap-3 px-4 sm:flex-row md:gap-8"
            >
              <NuxtLink
                v-for="cta in modal.ctas"
                :key="cta.href + cta.label"
                :to="cta.href.startsWith('/') ? localePath(cta.href) : cta.href"
                class="flex w-full items-center justify-center gap-2 rounded-full px-5 py-3 text-xs font-semibold uppercase tracking-wide transition hover:scale-105 hover:shadow-lg sm:w-52"
                :class="cta.variant === 'primary' ? 'bg-prod-accent text-prod-primary' : 'border border-prod-neutral bg-prod-primary text-prod-primary-content'"
                @click="close"
              >
                {{ cta.label }}
              </NuxtLink>
            </div>
            <div
              v-else
              class="mt-2 flex w-full max-w-2xl flex-col items-center justify-center gap-3 px-4 sm:flex-row md:gap-8"
            >
              <NuxtLink
                :to="localePath('nous-trouver')"
                class="flex w-full items-center justify-center gap-3 rounded-full border border-prod-neutral bg-prod-primary px-4 py-2 text-xs font-semibold uppercase tracking-wide text-prod-primary-content opacity-85 transition hover:scale-105 hover:opacity-100 hover:shadow-lg sm:w-52"
                @click="close"
              >
                <span class="grid size-8 place-items-center rounded-full bg-prod-base-100 text-prod-primary">
                  <UIcon
                    name="i-lucide-map-pin"
                    class="size-5"
                  />
                </span>
                <span class="text-left leading-tight">Nous<br>Trouver</span>
              </NuxtLink>
              <NuxtLink
                :to="localePath('la-carte')"
                class="flex w-full items-center justify-center gap-3 rounded-full bg-prod-accent px-4 py-2 text-xs font-semibold uppercase tracking-wide text-prod-primary transition hover:scale-105 hover:shadow-lg sm:w-52"
                data-track="menu_cta_clicked"
                data-track-destination="la-carte"
                @click="close"
              >
                <span class="grid size-8 place-items-center rounded-full bg-prod-primary text-prod-accent">
                  <UIcon
                    name="i-lucide-utensils"
                    class="size-5"
                  />
                </span>
                <span class="text-left leading-tight">La Carte<br>{{ data?.menu?.name || 'Automne-Hiver' }}</span>
              </NuxtLink>
            </div>
          </div>

          <div class="relative z-10 w-24 opacity-70 md:w-32 lg:w-36">
            <SiteLogoMinify class="invert" />
          </div>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>
