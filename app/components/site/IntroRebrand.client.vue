<script setup lang="ts">
import {
  INTRO_DEFAULT_ENDS_AT,
  INTRO_DEFAULT_MAX_VIEWS,
  isIntroExcludedPath,
  nextIntroRecord,
  readIntroRecord,
  shouldPlayIntro,
  writeIntroRecord,
} from '~~/shared/domain/intro'

type IntroPhase = 'veil' | 'hold' | 'morph' | 'reveal' | 'settled'

interface EmberParticle {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  color: string
  life: number
  maxLife: number
  delay: number
}

const EMBER_COLORS = ['#ECBC55', '#E0AA3E', '#D6832A', '#803920', '#383F41'] as const
const PARTICLE_COUNT = 40

const { t } = useI18n()
const route = useRoute()
const runtimeConfig = useRuntimeConfig()
const { markIntroPlayed, setIntroActive } = useIntroGate()

const visible = ref(false)
const phase = ref<IntroPhase>('veil')
const step = ref<1 | 2>(1)
const showSkip = ref(false)
const instantPose = ref(false)
const reducedMotion = ref(false)

const dialogRef = useTemplateRef<HTMLDivElement>('dialogRef')
const closeBtn = useTemplateRef<HTMLButtonElement>('closeBtn')
const ctaBtn = useTemplateRef<HTMLButtonElement>('ctaBtn')
const canvasRef = useTemplateRef<HTMLCanvasElement>('canvasRef')

const timers: number[] = []
let rafId: number | null = null
let keydownController: AbortController | null = null
let previousFocus: HTMLElement | null = null
let cleanedUp = false

const isMorphed = computed(() => phase.value === 'morph' || phase.value === 'reveal' || phase.value === 'settled')
const isRevealed = computed(() => phase.value === 'reveal' || phase.value === 'settled')
const isMorphing = computed(() => phase.value === 'morph' && !instantPose.value && !reducedMotion.value)
const showMichWordmark = computed(() => isMorphed.value && step.value === 1)

function schedule(fn: () => void, delayMs: number): void {
  const id = window.setTimeout(fn, delayMs)
  timers.push(id)
}

function clearAllTimers(): void {
  while (timers.length > 0) {
    const id = timers.pop()
    if (id !== undefined) window.clearTimeout(id)
  }
}

function stopEmbers(): void {
  if (rafId !== null) {
    window.cancelAnimationFrame(rafId)
    rafId = null
  }
  const canvas = canvasRef.value
  if (canvas) {
    const ctx = canvas.getContext('2d')
    ctx?.clearRect(0, 0, canvas.width, canvas.height)
  }
}

function setBackgroundInert(isInert: boolean): void {
  const root = document.getElementById('__nuxt')
  if (!root) return
  if (isInert) root.setAttribute('inert', '')
  else root.removeAttribute('inert')
}

function safeLocalStorage(): Storage | null {
  try {
    return window.localStorage
  }
  catch {
    return null
  }
}

function getFocusableElements(container: HTMLElement | null): HTMLElement[] {
  if (!container) return []
  const selector = [
    'a[href]',
    'button:not([disabled])',
    'input:not([disabled])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    '[tabindex]:not([tabindex="-1"])',
  ].join(', ')
  return Array.from(container.querySelectorAll<HTMLElement>(selector))
    .filter((el) => {
      if (el.hasAttribute('disabled')) return false
      if (el.getAttribute('aria-hidden') === 'true' || el.closest('[aria-hidden="true"]')) return false
      if (el.getClientRects().length === 0) return false
      return window.getComputedStyle(el).visibility !== 'hidden'
    })
}

function startEmbers(): void {
  const canvas = canvasRef.value
  if (!canvas || reducedMotion.value || instantPose.value) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const rect = canvas.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0) return

  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const width = Math.round(rect.width)
  const height = Math.round(rect.height)
  canvas.width = Math.round(width * dpr)
  canvas.height = Math.round(height * dpr)
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

  const pool: EmberParticle[] = Array.from({ length: PARTICLE_COUNT }, (_, i) => {
    const spreadX = (Math.random() - 0.5) * width * 0.82
    const spreadY = (Math.random() - 0.5) * height * 0.45
    return {
      x: width * 0.5 + spreadX,
      y: height * 0.55 + spreadY,
      vx: (Math.random() - 0.42) * 0.55,
      vy: -(0.35 + Math.random() * 0.95),
      size: 1.4 + Math.random() * 2.4,
      color: EMBER_COLORS[i % EMBER_COLORS.length]!,
      life: 0,
      maxLife: 700 + Math.random() * 850,
      delay: Math.random() * 520,
    }
  })

  let lastTime = performance.now()
  const startTime = lastTime

  const tick = (now: number) => {
    const dt = Math.min(now - lastTime, 50)
    const elapsed = now - startTime
    lastTime = now

    ctx.clearRect(0, 0, width, height)
    let alive = false

    for (let i = 0; i < pool.length; i++) {
      const p = pool[i]!
      if (elapsed < p.delay) {
        alive = true
        continue
      }
      p.life += dt
      if (p.life >= p.maxLife) continue

      alive = true
      const progress = p.life / p.maxLife
      const step = dt / 16.67
      p.x += p.vx * step + Math.sin(p.life * 0.012 + i) * 0.18
      p.y += p.vy * step
      p.vy *= 0.992

      const alpha = progress < 0.2
        ? progress / 0.2
        : 1 - (progress - 0.2) / 0.8

      ctx.globalAlpha = Math.max(0, Math.min(1, alpha * 0.92))
      ctx.fillStyle = p.color
      ctx.beginPath()
      ctx.arc(p.x, p.y, p.size * (1 - progress * 0.35), 0, Math.PI * 2)
      ctx.fill()
    }

    ctx.globalAlpha = 1

    if (alive && visible.value && !instantPose.value) {
      rafId = window.requestAnimationFrame(tick)
    }
    else {
      stopEmbers()
    }
  }

  rafId = window.requestAnimationFrame(tick)
}

function skipToEnd(): void {
  clearAllTimers()
  stopEmbers()
  instantPose.value = true
  showSkip.value = false
  phase.value = 'settled'
  nextTick(() => {
    ctaBtn.value?.focus()
  })
}

function cleanup(): void {
  if (cleanedUp) return
  cleanedUp = true
  clearAllTimers()
  stopEmbers()
  keydownController?.abort()
  keydownController = null
  setBackgroundInert(false)
  document.body.style.overflow = ''
  setIntroActive(false)
}

function goToStep(nextStep: 1 | 2): void {
  step.value = nextStep
  nextTick(() => {
    ctaBtn.value?.focus()
  })
}

function close(): void {
  if (!visible.value) return
  visible.value = false
  cleanup()
  const target = previousFocus
  previousFocus = null
  nextTick(() => {
    if (target && target.isConnected) {
      target.focus()
    }
  })
}

function handleKeydown(event: KeyboardEvent): void {
  if (!visible.value) return
  if (event.key === 'Escape') {
    event.preventDefault()
    close()
    return
  }
  if (event.key === 'Tab') {
    const focusables = getFocusableElements(dialogRef.value)
    if (!focusables.length) {
      event.preventDefault()
      return
    }
    const first = focusables[0]!
    const last = focusables[focusables.length - 1]!
    const active = document.activeElement as HTMLElement | null
    if (event.shiftKey) {
      if (!active || active === first || !dialogRef.value?.contains(active)) {
        event.preventDefault()
        last.focus()
      }
    }
    else if (!active || active === last || !dialogRef.value?.contains(active)) {
      event.preventDefault()
      first.focus()
    }
  }
}

function runChoreography(): void {
  phase.value = 'veil'
  schedule(() => {
    showSkip.value = true
  }, 250)
  schedule(() => {
    phase.value = 'hold'
  }, 850)
  schedule(() => {
    phase.value = 'morph'
    nextTick(() => startEmbers())
  }, 1250)
  schedule(() => {
    stopEmbers()
    phase.value = 'reveal'
  }, 2950)
  schedule(() => {
    showSkip.value = false
  }, 4300)
  schedule(() => {
    phase.value = 'settled'
  }, 5000)
}

onMounted(() => {
  if (isIntroExcludedPath(route.path)) return

  const endsAt = (runtimeConfig.public.features?.introRebrandEndsAt as string | undefined) || INTRO_DEFAULT_ENDS_AT
  const storage = safeLocalStorage()
  const readResult = readIntroRecord(storage)
  if (!readResult.ok) return

  const eligible = shouldPlayIntro({
    now: new Date(),
    record: readResult.record,
    endsAt,
    maxViews: INTRO_DEFAULT_MAX_VIEWS,
  })
  if (!eligible) return

  const next = nextIntroRecord(readResult.record, 'start')
  if (!writeIntroRecord(storage, next)) return

  cleanedUp = false
  markIntroPlayed()
  setIntroActive(true)

  previousFocus = document.activeElement as HTMLElement | null
  reducedMotion.value = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  visible.value = true
  setBackgroundInert(true)
  document.body.style.overflow = 'hidden'

  keydownController = new AbortController()
  window.addEventListener('keydown', handleKeydown, { signal: keydownController.signal })

  if (reducedMotion.value) {
    instantPose.value = true
    showSkip.value = false
    phase.value = 'settled'
    nextTick(() => {
      ;(ctaBtn.value ?? closeBtn.value)?.focus()
    })
  }
  else {
    runChoreography()
    nextTick(() => {
      closeBtn.value?.focus()
    })
  }
})

onBeforeUnmount(() => {
  cleanup()
})
</script>

<template>
  <Teleport to="body">
    <Transition name="intro-fade">
      <div
        v-if="visible"
        ref="dialogRef"
        data-testid="intro-rebrand"
        :data-phase="phase"
        role="dialog"
        aria-modal="true"
        aria-labelledby="intro-rebrand-title"
        class="grain fixed inset-0 z-[60] flex min-h-dvh w-full items-center justify-center overflow-x-hidden overflow-y-auto bg-[#0e1011] px-5 py-14 text-[#f9efd9]"
        :class="{ 'intro-instant': instantPose || reducedMotion }"
      >
        <!-- Résumé complet accessible aux lecteurs d'écran avant la révélation des blocs visibles -->
        <p
          v-if="!isRevealed"
          class="sr-only"
        >
          {{ t('intro.srSummary') }}
        </p>

        <!-- Halo radial braise (compositor-only : transform + opacity) -->
        <div
          aria-hidden="true"
          class="intro-halo pointer-events-none fixed inset-0 flex items-center justify-center overflow-hidden"
          :class="[
            phase === 'veil' ? 'intro-halo--opening' : 'intro-halo--open',
            isMorphing && 'intro-halo--glow',
          ]"
        >
          <div class="intro-halo-disc" />
        </div>

        <!-- Bouton fermer (croix 44x44px haut-droite) -->
        <button
          ref="closeBtn"
          type="button"
          data-testid="intro-close"
          :aria-label="t('intro.close')"
          class="fixed right-4 top-4 z-20 inline-flex size-11 items-center justify-center rounded-full border border-[#f9efd9]/20 bg-[#0e1011]/70 text-[#f9efd9]/85 transition hover:border-[#ecbc55]/60 hover:bg-[#383f41]/60 hover:text-[#f9efd9]"
          @click="close"
        >
          <Icon
            name="i-lucide-x"
            aria-hidden="true"
            class="size-5"
          />
        </button>

        <!-- Scène centrale -->
        <div class="relative z-10 mx-auto flex w-full max-w-xl flex-col items-center text-center">
          <!-- Logo (emblème immobile + wordmark SESTINI PIZZA -> MICH PIZZA) -->
          <div
            class="intro-logo-stage flex w-full max-w-[300px] flex-col items-center sm:max-w-[340px]"
            :class="isRevealed ? 'intro-logo-stage--raised' : 'intro-logo-stage--centered'"
          >
            <!-- Emblème du four (100% immobile ; seule la flamme pulse légèrement) -->
            <svg
              viewBox="2 0 107 58"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
              class="w-32 sm:w-36"
            >
              <g id="intro-mich-emblem">
                <path
                  d="M91.9741 53.2509C92.4358 53.2509 92.811 52.8765 92.8007 52.415C92.7047 48.0938 91.8647 43.8213 90.3176 39.7855C90.1523 39.3544 89.6633 39.15 89.236 39.3248L83.8203 41.5403C83.393 41.7151 83.1895 42.2028 83.3523 42.6348C84.5325 45.7653 85.1824 49.0708 85.2753 52.415C85.2881 52.8765 85.6611 53.2509 86.1228 53.2509H91.9741Z"
                  fill="#444444"
                />
                <path
                  d="M88.3894 37.4122C88.8061 37.2134 88.9835 36.7139 88.7755 36.3018C86.8282 32.4431 84.2303 28.9488 81.0961 25.9726C80.7614 25.6546 80.232 25.6808 79.9216 26.0225L75.9877 30.3543C75.6774 30.6961 75.7037 31.2239 76.0367 31.5437C78.4498 33.8608 80.4596 36.5642 81.9835 39.5425C82.1938 39.9535 82.6917 40.1308 83.1084 39.932L88.3894 37.4122Z"
                  fill="#444444"
                />
                <path
                  d="M78.4204 24.7311C78.7119 24.3731 78.6587 23.8458 78.2943 23.5622C74.8832 20.9079 71.0401 18.8613 66.9339 17.5124C66.4953 17.3683 66.028 17.6184 65.8937 18.0601L64.1916 23.6586C64.0573 24.1003 64.3069 24.5662 64.7447 24.7127C67.9171 25.7744 70.8904 27.3578 73.5421 29.3977C73.908 29.6792 74.4338 29.6263 74.7253 29.2683L78.4204 24.7311Z"
                  fill="#444444"
                />
                <path
                  d="M63.365 17.3884C63.4675 16.9383 63.1859 16.4893 62.7336 16.3968C58.4993 15.5304 54.1472 15.4004 49.8686 16.0124C49.4116 16.0777 49.1037 16.5091 49.1792 16.9646L50.1362 22.7374C50.2117 23.1929 50.642 23.4997 51.0993 23.4368C54.4136 22.9816 57.7807 23.0822 61.0619 23.7345C61.5147 23.8245 61.9625 23.544 62.0651 23.0938L63.365 17.3884Z"
                  fill="#444444"
                />
                <path
                  d="M46.4795 17.5168C46.3701 17.0683 45.9176 16.7924 45.4716 16.9117C41.2964 18.0289 37.3449 19.8574 33.7907 22.3168C33.411 22.5795 33.3283 23.1031 33.5994 23.4768L37.035 28.2136C37.306 28.5873 37.8281 28.6695 38.2091 28.4089C40.9707 26.5206 44.0279 25.1059 47.2547 24.2232C47.7 24.1014 47.9753 23.6503 47.8659 23.2018L46.4795 17.5168Z"
                  fill="#444444"
                />
                <path
                  d="M31.8871 24.7973C31.5946 24.4402 31.0672 24.3871 30.7167 24.6876C27.4349 27.5002 24.6623 30.8575 22.5207 34.6119C22.292 35.0129 22.4438 35.5207 22.8498 35.7405L27.9955 38.5262C28.4015 38.746 28.9077 38.5944 29.1387 38.1947C30.8124 35.2979 32.9575 32.7005 35.4856 30.5094C35.8344 30.207 35.8876 29.6812 35.5951 29.324L31.8871 24.7973Z"
                  fill="#444444"
                />
                <path
                  d="M21.6773 38.1055C21.2565 37.9154 20.7605 38.102 20.5798 38.5268C18.8881 42.5043 17.8944 46.7436 17.6425 51.0585C17.6156 51.5194 17.9771 51.907 18.4384 51.9237L24.286 52.1348C24.7473 52.1515 25.1336 51.7908 25.1631 51.3301C25.3766 47.9914 26.1454 44.7115 27.4377 41.6257C27.616 41.1998 27.4302 40.7051 27.0095 40.515L21.6773 38.1055Z"
                  fill="#444444"
                />
                <path
                  d="M108.171 53.5295C108.632 53.5295 109.007 53.1552 109 52.6936C108.955 49.8045 108.676 46.9238 108.166 44.0798C108.084 43.6254 107.645 43.33 107.192 43.4185L95.6975 45.6656C95.2445 45.7542 94.9499 46.1932 95.029 46.648C95.3765 48.6455 95.5722 50.6665 95.6144 52.6936C95.624 53.1552 95.9973 53.5295 96.459 53.5295H108.171Z"
                  fill="#F9F0DC"
                />
                <path
                  d="M106.673 41.0559C107.122 40.9466 107.397 40.4942 107.281 40.0474C105.672 33.8643 102.97 28.0191 99.3011 22.7884C99.036 22.4104 98.5127 22.3274 98.139 22.5984L88.6568 29.4725C88.283 29.7435 88.2005 30.2657 88.4636 30.6451C91.1145 34.467 93.0812 38.7205 94.2759 43.2158C94.3945 43.662 94.8458 43.9373 95.2943 43.828L106.673 41.0559Z"
                  fill="#F9F0DC"
                />
                <path
                  d="M96.7628 20.7838C97.1246 20.497 97.1857 19.9707 96.8933 19.6135C92.8459 14.6702 87.9464 10.4912 82.4265 7.27441C82.0277 7.04196 81.5177 7.18543 81.2915 7.5879L75.5535 17.798C75.3274 18.2005 75.4708 18.7094 75.8684 18.9439C79.8747 21.3067 83.4401 24.3477 86.4054 27.9311C86.6997 28.2868 87.2248 28.3481 87.5865 28.0613L96.7628 20.7838Z"
                  fill="#F9F0DC"
                />
                <path
                  d="M78.5496 6.15113C78.7517 5.73608 78.5794 5.23507 78.1613 5.0394C72.3747 2.33166 66.1501 0.681583 59.7822 0.167303C59.322 0.13014 58.9242 0.479993 58.8942 0.940698L58.1339 12.6281C58.1039 13.0888 58.4532 13.4857 58.9131 13.5252C63.5471 13.9238 68.0767 15.1245 72.2997 17.0739C72.7188 17.2673 73.2188 17.0956 73.421 16.6806L78.5496 6.15113Z"
                  fill="#F9F0DC"
                />
                <path
                  d="M55.473 0.82952C55.473 0.367841 55.0986 -0.0071063 54.637 0.000102229C48.2491 0.099858 41.9306 1.34232 35.9804 3.66866C35.5505 3.83677 35.346 4.32553 35.5208 4.75284L39.955 15.593C40.1298 16.0203 40.6176 16.2242 41.0484 16.0583C45.389 14.3872 49.987 13.4831 54.6371 13.3863C55.0986 13.3766 55.473 13.0033 55.473 12.5416V0.82952Z"
                  fill="#F9F0DC"
                />
                <path
                  d="M33.4785 5.6391C33.2859 5.21956 32.7892 5.03507 32.3728 5.23428C26.6095 7.99118 21.3861 11.7576 16.9499 16.3551C16.6294 16.6873 16.6475 17.2168 16.9847 17.5322L25.5384 25.5323C25.8755 25.8476 26.4039 25.8292 26.7262 25.4987C29.9732 22.1684 33.7742 19.4277 37.9595 17.3988C38.375 17.1974 38.5593 16.7019 38.3666 16.2823L33.4785 5.6391Z"
                  fill="#F9F0DC"
                />
                <path
                  d="M15.0756 19.6888C14.7217 19.3923 14.194 19.4385 13.9031 19.797C9.87762 24.7581 6.77262 30.3999 4.73509 36.4553C4.58785 36.8928 4.8312 37.3635 5.27099 37.5039L16.4279 41.0654C16.8677 41.2058 17.3372 40.9627 17.4867 40.5259C18.993 36.1253 21.2525 32.0198 24.1643 28.3927C24.4533 28.0327 24.4075 27.506 24.0536 27.2096L15.0756 19.6888Z"
                  fill="#F9F0DC"
                />
                <path
                  d="M4.63069 39.6689C4.18528 39.5475 3.72512 39.81 3.61066 40.2572C2.71366 43.7627 2.17434 47.35 2.00096 50.9642C1.97884 51.4254 2.34148 51.8116 2.8029 51.8265L14.5083 52.205C14.9698 52.2199 15.355 51.8578 15.3795 51.3968C15.5162 48.8263 15.8998 46.2749 16.525 43.7779C16.6371 43.33 16.3753 42.8707 15.9299 42.7493L4.63069 39.6689Z"
                  fill="#F9F0DC"
                />
                <path
                  d="M42.3338 45.027L70.1938 52.4924C71.1647 54.3625 71.2614 56.3561 68.7181 58L40.8581 50.5346C39.1024 48.4542 40.0141 45.8365 42.3338 45.027Z"
                  fill="#444444"
                />
                <path
                  d="M43.7866 46.1111L53.5965 48.7398L53.507 49.0736L43.6972 46.4449L43.7866 46.1111Z"
                  fill="#303636"
                />
                <path
                  d="M50.0996 49.2338L63.8334 52.9139L63.7439 53.2477L50.0101 49.5676L50.0996 49.2338Z"
                  fill="#303636"
                />
                <path
                  d="M43.3741 49.2204L53.1839 51.8491L53.0945 52.1829L43.2847 49.5542L43.3741 49.2204Z"
                  fill="#303636"
                />
                <path
                  d="M59.0698 53.4263L68.8797 56.0549L68.7903 56.3887L58.9804 53.7601L59.0698 53.4263Z"
                  fill="#303636"
                />
                <path
                  d="M59.8748 50.4222L69.6846 53.0508L69.5952 53.3846L59.7853 50.7559L59.8748 50.4222Z"
                  fill="#303636"
                />
                <path
                  d="M40.858 51.8586L68.718 44.3932C70.4938 45.5273 71.5743 47.2054 70.1936 49.9008L42.3337 57.3662C39.7731 56.4424 39.2537 53.7195 40.858 51.8586Z"
                  fill="#444444"
                />
                <path
                  d="M42.9368 52.5537L52.7466 49.9251L52.8361 50.2589L43.0262 52.8875L42.9368 52.5537Z"
                  fill="#303636"
                />
                <path
                  d="M49.9652 52.1014L63.699 48.4213L63.7884 48.7551L50.0546 52.4352L49.9652 52.1014Z"
                  fill="#303636"
                />
                <path
                  d="M44.1341 55.4527L53.9439 52.824L54.0334 53.1578L44.2235 55.7865L44.1341 55.4527Z"
                  fill="#303636"
                />
                <path
                  d="M59.8298 51.2469L69.6397 48.6182L69.7291 48.952L59.9193 51.5806L59.8298 51.2469Z"
                  fill="#303636"
                />
                <path
                  d="M59.0249 48.2427L68.8348 45.6141L68.9242 45.9478L59.1144 48.5765L59.0249 48.2427Z"
                  fill="#303636"
                />
                <g
                  class="intro-flame"
                  :class="isMorphing && 'intro-flame--pulse'"
                >
                  <path
                    d="M56.1073 51.224C55.0283 51.2303 54.585 51.2428 54.5056 51.2545C54.4851 51.2517 54.4634 51.249 54.4409 51.2465C54.0296 51.1995 53.3885 51.0336 52.9557 50.8619C51.6347 50.3382 50.5148 49.2463 50.0851 48.0632C49.6309 46.8128 49.7639 45.6327 50.5447 43.9841C51.2217 42.5546 52.5131 40.6835 54.0791 38.8635C54.2995 38.6073 54.5199 38.3779 54.5689 38.3539C54.692 38.2933 54.9132 38.3461 54.9868 38.4536C55.0289 38.5153 55.0554 38.7555 55.072 39.2258C55.0999 40.0157 55.1819 40.4845 55.3953 41.0741C55.6764 41.8511 56.0527 42.4147 56.6268 42.9191C57.2485 43.4653 57.5811 43.6094 57.7998 43.4274C57.9157 43.3309 58.1059 42.9242 58.1909 42.591C58.2919 42.1956 58.4943 42.0392 58.7453 42.1627C58.8482 42.2133 59.2737 42.9062 59.686 43.6944C60.682 45.5988 60.8204 47.0121 60.1478 48.4136C59.8935 48.9437 59.5989 49.3295 59.0874 49.8025C58.2504 50.5767 57.334 51.0138 56.1073 51.224Z"
                    fill="#E0AA3E"
                  />
                  <path
                    d="M56.3746 30.6507C60.1825 34.9442 62.7603 38.9815 63.5577 41.9006C64.0438 43.68 63.8855 45.2873 63.0695 46.8597C62.6541 47.6601 62.2467 48.2032 61.5824 48.8418C60.2142 50.1572 58.3771 51.0004 56.3488 51.2439C55.9747 51.2887 54.9389 51.2852 54.6006 51.2693C54.5737 51.2644 54.5415 51.2594 54.5056 51.2545C54.585 51.2428 55.0283 51.2303 56.1073 51.224C57.334 51.0138 58.2504 50.5767 59.0874 49.8025C59.5989 49.3295 59.8935 48.9437 60.1478 48.4136C60.8204 47.0121 60.682 45.5988 59.686 43.6944C59.2737 42.9062 58.8482 42.2133 58.7453 42.1627C58.4943 42.0392 58.2919 42.1956 58.1909 42.591C58.1059 42.9242 57.9157 43.3309 57.7998 43.4274C57.5811 43.6094 57.2485 43.4653 56.6268 42.9191C56.0527 42.4147 55.6764 41.8511 55.3953 41.0741C55.1819 40.4845 55.0999 40.0157 55.072 39.2258C55.0554 38.7555 55.0289 38.5153 54.9868 38.4536C54.9132 38.3461 54.692 38.2933 54.5689 38.3539C54.5199 38.3779 54.2995 38.6073 54.0791 38.8635C52.5131 40.6835 51.2217 42.5546 50.5447 43.9841C49.7639 45.6327 49.6309 46.8128 50.0851 48.0632C50.5148 49.2463 51.6347 50.3382 52.9557 50.8619C53.3885 51.0336 54.0296 51.1995 54.4409 51.2465C54.4634 51.249 54.4851 51.2517 54.5056 51.2545C54.469 51.2599 54.5095 51.265 54.6006 51.2693C54.6558 51.2794 54.6879 51.2889 54.6817 51.2946C54.6487 51.325 53.8074 51.2281 53.3253 51.1385C52.025 50.8968 50.6287 50.2869 49.5626 49.4951C49.0896 49.1438 48.3911 48.461 48.0272 47.9942C47.4521 47.2564 46.9088 46.1248 46.7166 45.2648C46.2789 43.3053 46.7246 41.3432 48.2387 38.5638C48.7 37.717 49.4797 36.4434 49.6254 36.2985C49.7518 36.1728 49.988 36.1737 50.1258 36.3005C50.2072 36.3753 50.2402 36.4744 50.2809 36.7665C50.3712 37.4141 50.5872 38.014 50.9009 38.489C51.0746 38.752 51.2005 38.8534 51.3532 38.8534C51.55 38.8534 52.4033 38.2773 52.9439 37.7794C53.572 37.2009 53.9712 36.6919 54.3566 35.9778C54.6942 35.3524 54.8615 34.9287 55.0523 34.2157C55.3025 33.2812 55.3404 32.9477 55.3547 31.5562C55.3696 30.1021 55.3643 30.1231 55.7141 30.1231C55.9064 30.1231 55.9075 30.124 56.3746 30.6507Z"
                    fill="#E0AA3E"
                  />
                  <path
                    d="M54.417 38.9104C51.9094 41.4856 50.2118 43.9071 49.6867 45.658C49.3666 46.7252 49.4708 47.6893 50.0082 48.6324C50.2818 49.1124 50.5501 49.4382 50.9875 49.8212C51.8885 50.6102 53.0984 51.1159 54.4341 51.2619C54.7702 51.2987 55.8795 51.2999 55.5717 51.2796C55.4613 51.2723 55.1688 51.2622 54.5931 51.25C53.7852 51.124 53.1818 50.8618 52.6306 50.3974C52.2937 50.1137 52.0997 49.8823 51.9323 49.5644C51.4893 48.7238 51.5804 47.8761 52.2364 46.7339C52.5079 46.2611 52.7881 45.8455 52.8559 45.8152C53.0211 45.7411 53.1545 45.8349 53.2209 46.072C53.2769 46.2719 53.4022 46.5159 53.4785 46.5737C53.6226 46.6829 53.8415 46.5965 54.2509 46.2689C54.629 45.9663 54.8768 45.6283 55.062 45.1623C55.2025 44.8086 55.2565 44.5275 55.2748 44.0537C55.2858 43.7716 55.3033 43.6275 55.331 43.5905C55.3794 43.526 55.5251 43.4943 55.6062 43.5307C55.6384 43.5451 55.7836 43.6827 55.9287 43.8363C56.96 44.928 57.8104 46.0502 58.2563 46.9076C58.7704 47.8964 58.858 48.6042 58.5589 49.3542C58.2759 50.0638 57.5384 50.7187 56.6685 51.0328C56.3835 51.1358 55.9613 51.2353 55.6904 51.2635C55.6425 51.2685 55.6005 51.2743 55.5717 51.2796C55.5438 51.2847 55.5283 51.2894 55.5319 51.2924C55.5536 51.3106 55.8007 51.3045 56.4251 51.1987C57.2814 51.0537 58.2009 50.6879 58.903 50.213C59.2145 50.0023 59.6744 49.5928 59.9141 49.3128C60.2929 48.8703 60.6507 48.1916 60.7772 47.6758C61.0655 46.5005 60.7719 45.3236 59.7748 43.6566C59.471 43.1487 58.9576 42.3848 58.8616 42.2979C58.7784 42.2225 58.6229 42.2231 58.5321 42.2991C58.4785 42.344 58.4568 42.4034 58.43 42.5786C58.3705 42.967 58.2283 43.3269 58.0216 43.6118C57.9072 43.7695 57.8244 43.8303 57.7238 43.8303C57.5942 43.8303 57.0323 43.4848 56.6763 43.1861C56.2626 42.8391 55.9998 42.5339 55.746 42.1056C55.5237 41.7304 55.4135 41.4763 55.2878 41.0487C55.1231 40.4882 55.0981 40.2882 55.0887 39.4536C55.0789 38.5814 55.0823 38.594 54.852 38.594C54.7254 38.594 54.7247 38.5945 54.417 38.9104Z"
                    fill-rule="evenodd"
                    clip-rule="evenodd"
                    fill="#F9F0DC"
                  />
                  <path
                    d="M54.5931 51.25C55.1688 51.2622 55.4613 51.2723 55.5717 51.2796C55.6005 51.2743 55.6425 51.2685 55.6904 51.2635C55.9613 51.2353 56.3835 51.1358 56.6685 51.0328C57.5384 50.7187 58.2759 50.0638 58.5589 49.3542C58.858 48.6042 58.7704 47.8964 58.2563 46.9076C57.8104 46.0502 56.96 44.928 55.9287 43.8363C55.7836 43.6827 55.6384 43.5451 55.6062 43.5307C55.5251 43.4943 55.3794 43.526 55.331 43.5905C55.3033 43.6275 55.2858 43.7716 55.2748 44.0537C55.2565 44.5275 55.2025 44.8086 55.062 45.1623C54.8768 45.6283 54.629 45.9663 54.2509 46.2689C53.8415 46.5965 53.6226 46.6829 53.4785 46.5737C53.4022 46.5159 53.2769 46.2719 53.2209 46.072C53.1545 45.8349 53.0211 45.7411 52.8559 45.8152C52.7881 45.8455 52.5079 46.2611 52.2364 46.7339C51.5804 47.8761 51.4893 48.7238 51.9323 49.5644C52.0997 49.8823 52.2937 50.1137 52.6306 50.3974C53.1818 50.8618 53.7852 51.124 54.5931 51.25Z"
                    fill="#F9F0DC"
                  />
                </g>
              </g>
            </svg>

            <!-- Zone wordmark : cellule Grid 1/1 (aspect-ratio 240/43, CLS=0) + Canvas braises localisé -->
            <div class="relative mt-3 w-full">
              <canvas
                ref="canvasRef"
                aria-hidden="true"
                class="pointer-events-none absolute -inset-x-6 -inset-y-8 z-20 h-[calc(100%+4rem)] w-[calc(100%+3rem)]"
              />

              <div class="intro-wordmark-grid">
                <span
                  aria-hidden="true"
                  class="intro-wordmark-layer intro-wordmark-sestini flex items-center justify-center whitespace-nowrap font-cinzel-deco text-[1.65rem] font-normal tracking-[0.06em] text-[#F9EFD9] sm:text-[1.95rem]"
                  :class="showMichWordmark ? 'intro-wordmark-sestini--out' : 'intro-wordmark-sestini--in'"
                >
                  SESTINI PIZZA
                </span>

                <svg
                  viewBox="0 0 240 43"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  aria-hidden="true"
                  class="intro-wordmark-layer intro-wordmark-mich size-full"
                  :class="showMichWordmark ? 'intro-wordmark-mich--in' : 'intro-wordmark-mich--out'"
                >
                  <path
                    d="M49.014 40.614C49.182 40.614 49.35 40.614 49.518 40.614V41.034C48.734 41.146 47.852 41.202 46.872 41.202C45.92 41.202 44.73 40.992 43.302 40.572C41.902 40.152 40.628 39.368 39.48 38.22C37.128 35.868 35.7 32.816 35.196 29.064L32.634 10.374L23.898 30.114C23.114 31.822 22.638 33.25 22.47 34.398H22.05L11.172 10.752L9.324 31.626C9.268 32.102 9.408 32.522 9.744 32.886C10.108 33.25 10.5 33.432 10.92 33.432H11.592V33.81H3.444V33.39H4.116C4.872 33.39 5.53 33.166 6.09 32.718C6.678 32.242 7.042 31.626 7.182 30.87L9.828 7.93799C7.364 3.094 4.41 0.671996 0.965995 0.671996C0.657995 0.671996 0.335995 0.685996 -4.76837e-06 0.713995V0.293996C0.755995 0.0979953 1.372 -5.24521e-06 1.848 -5.24521e-06C2.324 -5.24521e-06 2.842 0.0279951 3.402 0.0839963C3.962 0.111996 4.62 0.237996 5.376 0.461996C6.132 0.685997 6.846 1.022 7.518 1.47C8.19 1.89 8.778 2.338 9.282 2.814C9.786 3.262 10.262 3.766 10.71 4.326C11.466 5.334 12.068 6.3 12.516 7.224L22.638 29.148L33.936 3.822H34.314L38.22 28.686C38.808 32.606 40.068 35.574 42 37.59C43.96 39.606 46.298 40.614 49.014 40.614ZM50.4499 10.01V33.81H48.2399V10.01H50.4499ZM48.3419 31.328V33.81H45.6219V33.47C45.6219 33.47 45.6899 33.47 45.8259 33.47C45.9846 33.47 46.0639 33.47 46.0639 33.47C46.6532 33.47 47.1519 33.266 47.5599 32.858C47.9906 32.4273 48.2172 31.9173 48.2399 31.328H48.3419ZM48.3419 12.492H48.2399C48.2172 11.9027 47.9906 11.404 47.5599 10.996C47.1519 10.5653 46.6532 10.35 46.0639 10.35C46.0639 10.35 45.9846 10.35 45.8259 10.35C45.6899 10.35 45.6219 10.35 45.6219 10.35V10.01H48.3419V12.492ZM50.3479 31.328H50.4499C50.4726 31.9173 50.6879 32.4273 51.0959 32.858C51.5266 33.266 52.0366 33.47 52.6259 33.47C52.6259 33.47 52.6939 33.47 52.8299 33.47C52.9659 33.47 53.0452 33.47 53.0679 33.47V33.81H50.3479V31.328ZM50.3479 12.492V10.01H53.0679V10.35C53.0452 10.35 52.9659 10.35 52.8299 10.35C52.6939 10.35 52.6259 10.35 52.6259 10.35C52.0366 10.35 51.5266 10.5653 51.0959 10.996C50.6879 11.404 50.4726 11.9027 50.4499 12.492H50.3479ZM79.9061 23.882L79.4981 29.22C78.9088 30.1947 78.1608 31.0673 77.2541 31.838C76.3701 32.586 75.3161 33.1867 74.0921 33.64C72.8908 34.0707 71.5081 34.286 69.9441 34.286C67.5868 34.2633 65.4901 33.742 63.6541 32.722C61.8181 31.702 60.3788 30.274 59.3361 28.438C58.3161 26.5793 57.8061 24.392 57.8061 21.876C57.8061 19.4053 58.3161 17.252 59.3361 15.416C60.3561 13.5573 61.7841 12.118 63.6201 11.098C65.4788 10.0553 67.6548 9.534 70.1481 9.534C71.8254 9.534 73.3328 9.76066 74.6701 10.214C76.0301 10.6447 77.2088 11.1887 78.2061 11.846L78.8861 16.64H78.5801C78.0814 14.6453 77.0614 13.138 75.5201 12.118C73.9788 11.0753 72.1881 10.554 70.1481 10.554C68.1534 10.554 66.4194 11.03 64.9461 11.982C63.4954 12.9113 62.3621 14.226 61.5461 15.926C60.7528 17.6033 60.3561 19.5753 60.3561 21.842C60.3561 24.1087 60.7528 26.092 61.5461 27.792C62.3621 29.492 63.4841 30.818 64.9121 31.77C66.3628 32.722 68.0401 33.2207 69.9441 33.266C71.5534 33.266 73.0381 32.9713 74.3981 32.382C75.7808 31.77 76.9368 30.784 77.8661 29.424C78.7954 28.0413 79.3848 26.194 79.6341 23.882H79.9061ZM105.942 10.01V33.81H103.732V10.01H105.942ZM89.8261 10.01V33.81H87.6161V10.01H89.8261ZM104.038 21.536V22.556H89.4861V21.536H104.038ZM87.7181 31.328V33.81H84.9981V33.47C84.9981 33.47 85.0661 33.47 85.2021 33.47C85.3608 33.47 85.4401 33.47 85.4401 33.47C86.0295 33.47 86.5281 33.266 86.9361 32.858C87.3668 32.4273 87.5935 31.9173 87.6161 31.328H87.7181ZM87.7181 12.492H87.6161C87.5935 11.9027 87.3668 11.404 86.9361 10.996C86.5281 10.5653 86.0295 10.35 85.4401 10.35C85.4401 10.35 85.3608 10.35 85.2021 10.35C85.0661 10.35 84.9981 10.35 84.9981 10.35V10.01H87.7181V12.492ZM89.7241 31.328H89.8261C89.8488 31.9173 90.0641 32.4273 90.4721 32.858C90.9028 33.266 91.4128 33.47 92.0021 33.47C92.0021 33.47 92.0701 33.47 92.2061 33.47C92.3421 33.47 92.4215 33.47 92.4441 33.47V33.81H89.7241V31.328ZM89.7241 12.492V10.01H92.4441V10.35C92.4215 10.35 92.3421 10.35 92.2061 10.35C92.0701 10.35 92.0021 10.35 92.0021 10.35C91.4128 10.35 90.9028 10.5653 90.4721 10.996C90.0641 11.404 89.8488 11.9027 89.8261 12.492H89.7241ZM103.834 31.328V33.81H101.114V33.47C101.137 33.47 101.216 33.47 101.352 33.47C101.488 33.47 101.556 33.47 101.556 33.47C102.145 33.47 102.655 33.266 103.086 32.858C103.517 32.4273 103.732 31.9173 103.732 31.328H103.834ZM103.834 12.492H103.732C103.732 11.9027 103.517 11.404 103.086 10.996C102.655 10.5653 102.145 10.35 101.556 10.35C101.556 10.35 101.488 10.35 101.352 10.35C101.216 10.35 101.137 10.35 101.114 10.35V10.01H103.834V12.492ZM105.84 31.328H105.942C105.965 31.9173 106.18 32.4273 106.588 32.858C107.019 33.266 107.529 33.47 108.118 33.47C108.118 33.47 108.186 33.47 108.322 33.47C108.481 33.47 108.56 33.47 108.56 33.47V33.81H105.84V31.328ZM105.84 12.492V10.01H108.56V10.35C108.56 10.35 108.481 10.35 108.322 10.35C108.186 10.35 108.118 10.35 108.118 10.35C107.529 10.35 107.019 10.5653 106.588 10.996C106.18 11.404 105.965 11.9027 105.942 12.492H105.84ZM128.262 10.01H132.75C134.201 10.01 135.448 10.2707 136.49 10.792C137.533 11.3133 138.338 12.0727 138.904 13.07C139.471 14.0447 139.754 15.212 139.754 16.572C139.754 17.6147 139.55 18.5553 139.142 19.394C138.734 20.21 138.19 20.9013 137.51 21.468C136.83 22.0347 136.06 22.4653 135.198 22.76C134.337 23.032 133.442 23.134 132.512 23.066C131.606 22.998 130.722 22.7373 129.86 22.284V21.944C129.86 21.944 130.053 21.978 130.438 22.046C130.824 22.0913 131.311 22.1027 131.9 22.08C132.512 22.0347 133.147 21.91 133.804 21.706C134.484 21.4793 135.108 21.094 135.674 20.55C136.264 20.006 136.706 19.2467 137 18.272C137.068 18.0227 137.125 17.7167 137.17 17.354C137.216 16.9687 137.227 16.5947 137.204 16.232C137.182 14.668 136.774 13.41 135.98 12.458C135.187 11.506 134.065 11.03 132.614 11.03H128.602C128.602 11.03 128.568 10.9507 128.5 10.792C128.455 10.6107 128.398 10.4407 128.33 10.282C128.285 10.1007 128.262 10.01 128.262 10.01ZM128.704 10.01V33.81H126.494V10.01H128.704ZM126.596 31.328V33.81H123.876V33.47C123.876 33.47 123.944 33.47 124.08 33.47C124.239 33.47 124.318 33.47 124.318 33.47C124.908 33.47 125.406 33.266 125.814 32.858C126.245 32.4273 126.472 31.9173 126.494 31.328H126.596ZM126.596 12.492H126.494C126.494 11.9027 126.279 11.404 125.848 10.996C125.418 10.5653 124.908 10.35 124.318 10.35C124.318 10.35 124.25 10.35 124.114 10.35C123.978 10.35 123.91 10.35 123.91 10.35L123.876 10.01H126.596V12.492ZM128.602 31.328H128.704C128.727 31.9173 128.942 32.4273 129.35 32.858C129.781 33.266 130.291 33.47 130.88 33.47C130.88 33.47 130.948 33.47 131.084 33.47C131.243 33.47 131.322 33.47 131.322 33.47V33.81H128.602V31.328ZM149.521 10.01V33.81H147.311V10.01H149.521ZM147.413 31.328V33.81H144.693V33.47C144.693 33.47 144.761 33.47 144.897 33.47C145.056 33.47 145.135 33.47 145.135 33.47C145.725 33.47 146.223 33.266 146.631 32.858C147.062 32.4273 147.289 31.9173 147.311 31.328H147.413ZM147.413 12.492H147.311C147.289 11.9027 147.062 11.404 146.631 10.996C146.223 10.5653 145.725 10.35 145.135 10.35C145.135 10.35 145.056 10.35 144.897 10.35C144.761 10.35 144.693 10.35 144.693 10.35V10.01H147.413V12.492ZM149.419 31.328H149.521C149.544 31.9173 149.759 32.4273 150.167 32.858C150.598 33.266 151.108 33.47 151.697 33.47C151.697 33.47 151.765 33.47 151.901 33.47C152.037 33.47 152.117 33.47 152.139 33.47V33.81H149.419V31.328ZM149.419 12.492V10.01H152.139V10.35C152.117 10.35 152.037 10.35 151.901 10.35C151.765 10.35 151.697 10.35 151.697 10.35C151.108 10.35 150.598 10.5653 150.167 10.996C149.759 11.404 149.544 11.9027 149.521 12.492H149.419ZM175.222 9.534C175.222 9.534 175.222 9.59066 175.222 9.704C175.222 9.79466 175.222 9.84 175.222 9.84L160.058 33.81H157.542V33.504L171.822 10.996H158.018V9.976H171.618C172.071 9.976 172.547 9.95333 173.046 9.908C173.567 9.86266 174.02 9.806 174.406 9.738C174.814 9.67 175.086 9.602 175.222 9.534ZM175.46 32.79L175.256 33.81H159.718V32.79H175.46ZM176.48 28.574L175.358 33.81H170.87L171.108 32.96L171.482 32.79C172.751 32.79 173.76 32.382 174.508 31.566C175.278 30.75 175.822 29.7527 176.14 28.574H176.48ZM160.364 10.996C159.797 11.0187 159.321 11.2227 158.936 11.608C158.55 11.9933 158.358 12.4693 158.358 13.036V13.648H158.018V10.894H160.364V10.996ZM158.018 9.364C158.244 9.45466 158.584 9.54533 159.038 9.636C159.514 9.72666 160.035 9.806 160.602 9.87399C161.168 9.942 161.69 9.976 162.166 9.976L158.018 10.35V9.364ZM198.728 9.534C198.728 9.534 198.728 9.59066 198.728 9.704C198.728 9.79466 198.728 9.84 198.728 9.84L183.564 33.81H181.048V33.504L195.328 10.996H181.524V9.976H195.124C195.577 9.976 196.053 9.95333 196.552 9.908C197.073 9.86266 197.527 9.806 197.912 9.738C198.32 9.67 198.592 9.602 198.728 9.534ZM198.966 32.79L198.762 33.81H183.224V32.79H198.966ZM199.986 28.574L198.864 33.81H194.376L194.614 32.96L194.988 32.79C196.257 32.79 197.266 32.382 198.014 31.566C198.785 30.75 199.329 29.7527 199.646 28.574H199.986ZM183.87 10.996C183.303 11.0187 182.827 11.2227 182.442 11.608C182.057 11.9933 181.864 12.4693 181.864 13.036V13.648H181.524V10.894H183.87V10.996ZM181.524 9.364C181.751 9.45466 182.091 9.54533 182.544 9.636C183.02 9.72666 183.541 9.806 184.108 9.87399C184.675 9.942 185.196 9.976 185.672 9.976L181.524 10.35V9.364ZM207.156 5.184C208.846 4.482 210.471 4.131 212.031 4.131C213.331 4.131 214.67 4.612 216.048 5.574C216.802 6.094 217.647 7.108 218.583 8.616C219.207 9.656 220 11.541 220.962 14.271L225.72 27.765C226.812 30.781 227.917 33.173 229.035 34.941C230.179 36.735 231.219 38.074 232.155 38.958C233.091 39.868 234.066 40.505 235.08 40.869C236.094 41.233 236.926 41.415 237.576 41.415C238.252 41.415 238.85 41.363 239.37 41.259L239.409 41.649C238.161 42.065 236.939 42.273 235.743 42.273C234.547 42.273 233.351 41.961 232.155 41.337C230.959 40.739 229.841 39.894 228.801 38.802C226.565 36.54 224.667 33.095 223.107 28.467L221.586 24.021H210.9L208.209 30.963C208.079 31.275 208.014 31.587 208.014 31.899C208.014 32.211 208.144 32.549 208.404 32.913C208.69 33.251 209.119 33.42 209.691 33.42H210.003V33.81H202.164V33.42H202.515C203.139 33.42 203.75 33.238 204.348 32.874C204.946 32.484 205.44 31.912 205.83 31.158L215.502 7.99199C214.098 5.99 212.356 4.989 210.276 4.989C209.34 4.989 208.339 5.184 207.273 5.574L207.156 5.184ZM211.329 22.851H221.196L218.115 13.764C217.517 12.022 216.971 10.657 216.477 9.669L211.329 22.851Z"
                    fill="#F9EFD9"
                  />
                </svg>
              </div>
            </div>
          </div>

          <!-- Étape 1 : Annonce Mich Pizza en 4 blocs stagger (2950->5000ms) -->
          <div
            v-if="step === 1"
            class="mt-4 flex w-full flex-col items-center space-y-4 sm:mt-5"
            :class="isRevealed ? 'pointer-events-auto' : 'pointer-events-none'"
            :aria-hidden="isRevealed ? undefined : 'true'"
          >
            <!-- Bloc 1 : Surtitre + Titre -->
            <div
              class="intro-reveal-block intro-reveal-1 space-y-2"
              :class="isRevealed && 'intro-reveal-block--visible'"
            >
              <p class="eyebrow text-[#ecbc55]">
                {{ t('intro.eyebrow') }}
              </p>
              <h2
                id="intro-rebrand-title"
                class="text-balance font-cinzel text-2xl font-bold tracking-wide text-[#f9efd9] sm:text-3xl"
              >
                {{ t('intro.title') }}
              </h2>
            </div>

            <!-- Bloc 2 : Pizzas et emplacements habituels -->
            <p
              class="intro-reveal-block intro-reveal-2 max-w-md text-pretty text-sm leading-relaxed text-[#f9efd9]/90 sm:text-base"
              :class="isRevealed && 'intro-reveal-block--visible'"
            >
              {{ t('intro.block1') }}
            </p>

            <!-- Bloc 3 : Seul changement à Villeneuve-lès-Maguelone -->
            <p
              class="intro-reveal-block intro-reveal-3 max-w-md border-y border-[#e0aa3e]/35 bg-[#141718]/65 px-5 py-3.5 text-pretty text-sm leading-relaxed text-[#f9efd9] sm:text-base"
              :class="isRevealed && 'intro-reveal-block--visible'"
            >
              {{ t('intro.block2') }}
            </p>

            <!-- Bloc 4 : Réouverture + CTA -->
            <div
              class="intro-reveal-block intro-reveal-4 flex flex-col items-center gap-4 pt-1"
              :class="isRevealed && 'intro-reveal-block--visible'"
            >
              <p class="text-pretty font-medium text-[#ecbc55] sm:text-lg">
                {{ t('intro.block3') }}
              </p>
              <div class="flex flex-col items-center gap-3 sm:flex-row">
                <button
                  ref="ctaBtn"
                  type="button"
                  data-testid="intro-cta"
                  :tabindex="isRevealed ? undefined : -1"
                  :aria-hidden="isRevealed ? undefined : 'true'"
                  class="inline-flex min-h-[44px] cursor-pointer touch-manipulation items-center justify-center rounded-full border border-[#ecbc55]/30 bg-prod-accent px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-prod-primary transition-colors duration-150 hover:border-[#ecbc55]/55 hover:bg-prod-warning focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coconut-300 active:scale-95 sm:text-sm"
                  @click="close"
                >
                  {{ t('intro.cta') }}
                </button>
                <button
                  type="button"
                  data-testid="intro-next-meze"
                  :tabindex="isRevealed ? undefined : -1"
                  :aria-hidden="isRevealed ? undefined : 'true'"
                  class="inline-flex min-h-[44px] cursor-pointer touch-manipulation items-center justify-center gap-1.5 rounded-full border border-[#f9efd9]/25 bg-[#141718]/70 px-5 py-2.5 text-xs font-medium tracking-wide text-[#f9efd9]/90 transition hover:border-[#ecbc55]/60 hover:text-[#ecbc55] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coconut-300 sm:text-sm"
                  @click="goToStep(2)"
                >
                  <span>{{ t('intro.nextStep') }}</span>
                  <Icon
                    name="i-lucide-arrow-right"
                    aria-hidden="true"
                    class="size-4"
                  />
                </button>
              </div>
            </div>
          </div>

          <!-- Étape 2 : Carte dédiée au restaurant à Mèze -->
          <div
            v-else
            data-testid="intro-meze"
            class="mt-5 flex w-full max-w-md flex-col items-center space-y-4 sm:mt-6"
          >
            <div class="space-y-2">
              <p class="eyebrow text-[#ecbc55]">
                {{ t('intro.mezeEyebrow') }}
              </p>
              <h2
                id="intro-rebrand-title"
                class="text-balance font-cinzel text-2xl font-bold tracking-wide text-[#f9efd9] sm:text-3xl"
              >
                {{ t('intro.mezeTitle') }}
              </h2>
            </div>

            <div class="w-full space-y-3 rounded-2xl border border-[#e0aa3e]/35 bg-[#141718]/80 px-6 py-5 text-center shadow-lg">
              <p class="font-medium text-[#ecbc55] sm:text-base">
                {{ t('intro.mezeLead') }}
              </p>
              <p class="text-pretty text-sm leading-relaxed text-[#f9efd9]/90 sm:text-base">
                {{ t('intro.mezeText') }}
              </p>
              <p class="pt-1 text-pretty text-sm font-semibold text-[#ecbc55] sm:text-base">
                {{ t('intro.mezeDate') }}
              </p>
              <p class="text-pretty text-xs leading-relaxed text-[#f9efd9]/75 sm:text-sm">
                {{ t('intro.mezeMore') }}
              </p>
            </div>

            <div class="flex flex-col items-center gap-3 pt-1 sm:flex-row">
              <button
                ref="ctaBtn"
                type="button"
                data-testid="intro-cta"
                class="inline-flex min-h-[44px] cursor-pointer touch-manipulation items-center justify-center rounded-full border border-[#ecbc55]/30 bg-prod-accent px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-prod-primary transition-colors duration-150 hover:border-[#ecbc55]/55 hover:bg-prod-warning focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coconut-300 active:scale-95 sm:text-sm"
                @click="close"
              >
                {{ t('intro.cta') }}
              </button>
              <button
                type="button"
                data-testid="intro-back"
                class="inline-flex min-h-[44px] cursor-pointer touch-manipulation items-center justify-center gap-1.5 rounded-full border border-[#f9efd9]/25 px-5 py-2.5 text-xs font-medium tracking-wide text-[#f9efd9]/80 transition hover:border-[#ecbc55]/60 hover:text-[#f9efd9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coconut-300 sm:text-sm"
                @click="goToStep(1)"
              >
                <Icon
                  name="i-lucide-arrow-left"
                  aria-hidden="true"
                  class="size-4"
                />
                <span>{{ t('intro.back') }}</span>
              </button>
            </div>
          </div>

          <!-- Indicateur d'étape (visible une fois l'intro révélée) -->
          <div
            v-if="isRevealed"
            aria-hidden="true"
            class="mt-6 flex items-center gap-2"
          >
            <span
              class="h-1.5 rounded-full transition-all duration-300"
              :class="step === 1 ? 'w-6 bg-[#ecbc55]' : 'w-1.5 bg-[#f9efd9]/30'"
            />
            <span
              class="h-1.5 rounded-full transition-all duration-300"
              :class="step === 2 ? 'w-6 bg-[#ecbc55]' : 'w-1.5 bg-[#f9efd9]/30'"
            />
          </div>
        </div>

        <!-- Pilule « Passer l'animation » (250->4300ms, bas-centre mobile / bas-droite desktop) -->
        <Transition
          name="intro-skip"
          :css="!instantPose && !reducedMotion"
        >
          <button
            v-if="showSkip"
            type="button"
            data-testid="intro-skip"
            class="fixed bottom-6 left-1/2 z-20 -translate-x-1/2 rounded-full border border-[#f9efd9]/25 bg-[#0e1011]/85 px-4 py-2 text-xs font-medium tracking-wide text-[#f9efd9]/90 transition hover:border-[#ecbc55]/60 hover:text-[#f9efd9] md:left-auto md:right-6 md:translate-x-0"
            @click="skipToEnd"
          >
            {{ t('intro.skip') }}
          </button>
        </Transition>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.intro-halo-disc {
  width: min(120vmin, 760px);
  height: min(120vmin, 760px);
  border-radius: 9999px;
  background: radial-gradient(
    circle,
    rgb(236 188 85 / 0.24) 0%,
    rgb(214 131 42 / 0.14) 34%,
    rgb(128 57 32 / 0.08) 58%,
    transparent 74%
  );
  will-change: transform, opacity;
  transition: transform 850ms cubic-bezier(0.22, 1, 0.36, 1), opacity 850ms ease;
}

.intro-halo--opening .intro-halo-disc {
  opacity: 0;
  transform: scale(0.25);
  animation: intro-halo-expand 850ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
}

.intro-halo--open .intro-halo-disc {
  opacity: 0.9;
  transform: scale(1);
}

.intro-halo--glow .intro-halo-disc {
  opacity: 1;
  transform: scale(1.14);
}

@keyframes intro-halo-expand {
  from {
    opacity: 0;
    transform: scale(0.25);
  }
  to {
    opacity: 0.9;
    transform: scale(1);
  }
}

.intro-logo-stage {
  transform-origin: center bottom;
  will-change: transform, opacity;
  transition: transform 950ms cubic-bezier(0.22, 1, 0.36, 1), opacity 850ms cubic-bezier(0.22, 1, 0.36, 1);
}

.intro-logo-stage--centered {
  transform: translate3d(0, 8.5rem, 0) scale(1);
}

.intro-logo-stage--raised {
  transform: translate3d(0, 0, 0) scale(0.66);
}

@media (max-height: 680px) {
  .intro-logo-stage--centered {
    transform: translate3d(0, 6rem, 0) scale(0.95);
  }
}

.intro-flame {
  transform-box: fill-box;
  transform-origin: 50% 100%;
  will-change: transform, opacity;
}

.intro-flame--pulse {
  animation: intro-flame-pulse 650ms ease-in-out infinite alternate;
}

@keyframes intro-flame-pulse {
  0% {
    opacity: 0.9;
    transform: scale3d(1, 0.97, 1);
  }
  100% {
    opacity: 1;
    transform: scale3d(1.03, 1.08, 1);
  }
}

.intro-wordmark-grid {
  display: grid;
  width: 100%;
  aspect-ratio: 240 / 43;
  align-items: center;
  justify-items: center;
}

.intro-wordmark-layer {
  grid-area: 1 / 1;
  will-change: opacity, filter, transform;
}

.intro-wordmark-sestini {
  transition: opacity 1100ms cubic-bezier(0.22, 1, 0.36, 1), filter 1100ms cubic-bezier(0.22, 1, 0.36, 1), transform 1100ms cubic-bezier(0.22, 1, 0.36, 1);
}

.intro-wordmark-sestini--in {
  opacity: 1;
  filter: blur(0px);
  transform: scale(1);
}

.intro-wordmark-sestini--out {
  opacity: 0;
  filter: blur(10px);
  transform: scale(1.03);
}

.intro-wordmark-mich {
  transition: opacity 1250ms cubic-bezier(0.22, 1, 0.36, 1) 250ms, filter 1250ms cubic-bezier(0.22, 1, 0.36, 1) 250ms, transform 1250ms cubic-bezier(0.22, 1, 0.36, 1) 250ms;
}

.intro-wordmark-mich--out {
  opacity: 0;
  filter: blur(10px);
  transform: scale(0.97);
}

.intro-wordmark-mich--in {
  opacity: 1;
  filter: blur(0px);
  transform: scale(1);
}

.intro-reveal-block {
  opacity: 0;
  transform: translate3d(0, 14px, 0);
  will-change: transform, opacity;
  transition: opacity 650ms cubic-bezier(0.22, 1, 0.36, 1), transform 650ms cubic-bezier(0.22, 1, 0.36, 1);
}

.intro-reveal-block--visible {
  opacity: 1;
  transform: translate3d(0, 0, 0);
}

.intro-reveal-1.intro-reveal-block--visible {
  transition-delay: 150ms;
}

.intro-reveal-2.intro-reveal-block--visible {
  transition-delay: 450ms;
}

.intro-reveal-3.intro-reveal-block--visible {
  transition-delay: 750ms;
}

.intro-reveal-4.intro-reveal-block--visible {
  transition-delay: 1050ms;
}

/* Saut instantané (bouton Passer ou prefers-reduced-motion) */
.intro-instant .intro-halo-disc,
.intro-instant .intro-logo-stage,
.intro-instant .intro-wordmark-sestini,
.intro-instant .intro-wordmark-mich,
.intro-instant .intro-reveal-block {
  transition-duration: 0ms !important;
  transition-delay: 0ms !important;
  animation: none !important;
}

.intro-fade-enter-active,
.intro-fade-leave-active {
  transition: opacity 180ms ease;
}

.intro-fade-enter-from,
.intro-fade-leave-to {
  opacity: 0;
}

.intro-skip-enter-active,
.intro-skip-leave-active {
  transition: opacity 250ms ease, transform 250ms ease;
}

.intro-skip-enter-from,
.intro-skip-leave-to {
  opacity: 0;
  transform: translate3d(0, 6px, 0);
}

@media (prefers-reduced-motion: reduce) {
  .intro-fade-enter-active,
  .intro-fade-leave-active {
    transition-duration: 150ms !important;
  }
}
</style>
