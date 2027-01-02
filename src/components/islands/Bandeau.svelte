<script lang="ts">
  import { onDestroy, onMount, tick } from 'svelte'
  import type { NoticeDto } from '../../lib/site-data'

  let { notice, isHome, isMenuPage = false }: { notice: NoticeDto, isHome: boolean, isMenuPage?: boolean } = $props()

  let bannerVisible = $state(false)
  let bannerCovered = $state(false)
  let open = $state(false)
  let expandedId = $state<string | null>(null)
  let dialogEl = $state<HTMLDivElement | null>(null)
  let closeBtn = $state<HTMLButtonElement | null>(null)
  let prevFocus: HTMLElement | null = null

  const setInert = (on: boolean) => document.getElementById('app-shell')?.toggleAttribute('inert', on)

  async function openModal(trigger?: HTMLElement | null) {
    prevFocus = trigger ?? (document.activeElement as HTMLElement | null)
    expandedId ||= notice.featuredItems[0]?.id ?? null
    open = true
    document.body.style.overflow = 'hidden'
    setInert(true)
    await tick()
    closeBtn?.focus()
  }

  async function closeModal() {
    if (!open) return
    open = false
    setInert(false)
    document.body.style.overflow = ''
    const target = prevFocus
    prevFocus = null
    await tick()
    if (target?.isConnected) target.focus()
  }

  function dismissBanner() {
    bannerVisible = false
    try { localStorage.setItem(notice.storageKey, '1') }
    catch { /* ignored */ }
  }

  const portal = (node: HTMLElement) => {
    document.body.appendChild(node)
    return { destroy: () => node.remove() }
  }

  function onKeydown(e: KeyboardEvent) {
    if (!open) return
    if (e.key === 'Escape') {
      e.preventDefault()
      return closeModal()
    }
    if (e.key !== 'Tab' || !dialogEl) return
    const items = Array.from(dialogEl.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),[tabindex]:not([tabindex="-1"])'))
      .filter(el => el.offsetParent !== null)
    if (!items.length) return e.preventDefault()
    const first = items[0]!
    const last = items.at(-1)!
    const cur = document.activeElement
    if (e.shiftKey && (!cur || cur === first || !dialogEl.contains(cur))) {
      e.preventDefault()
      last.focus()
    }
    else if (!e.shiftKey && (!cur || cur === last || !dialogEl.contains(cur))) {
      e.preventDefault()
      first.focus()
    }
  }

  const onOpen = (e: Event) => openModal((e as CustomEvent<{ trigger?: HTMLElement | null }>).detail?.trigger)
  const onCovered = (e: Event) => { if (isMenuPage) bannerCovered = Boolean((e as CustomEvent<boolean>).detail) }

  onMount(() => {
    expandedId = notice.featuredItems[0]?.id ?? null
    if (notice.isAnnouncement || isHome) {
      try { bannerVisible = !localStorage.getItem(notice.storageKey) }
      catch { bannerVisible = true }
    }
    window.addEventListener('keydown', onKeydown)
    window.addEventListener('mich:open-notice', onOpen)
    window.addEventListener('mich:banner-covered', onCovered)
  })

  onDestroy(() => {
    if (typeof window === 'undefined') return
    window.removeEventListener('keydown', onKeydown)
    window.removeEventListener('mich:open-notice', onOpen)
    window.removeEventListener('mich:banner-covered', onCovered)
    setInert(false)
    document.body.style.overflow = ''
  })
</script>

{#if bannerVisible}
  <div hidden={open || bannerCovered} role="region" aria-label={notice.labels.current} class="pointer-events-none fixed inset-x-0 top-14 z-30 px-3 pt-2 md:top-16">
    <div class="pointer-events-auto mx-auto flex max-w-3xl items-center justify-between gap-2 rounded-full border border-coconut-300/35 bg-prod-base-200/95 px-3 py-1.5 text-xs text-prod-primary shadow-lg backdrop-blur-md sm:gap-3 sm:px-4 sm:py-2 sm:text-sm">
      <p class="min-w-0 flex-1 truncate font-medium">
        <span aria-hidden="true" class="mr-1.5 inline-block size-2 rounded-full bg-coconut-300 align-middle"></span>
        {notice.bannerSummary}
      </p>
      <div class="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <button type="button" class="inline-flex min-h-7 items-center rounded-full bg-coconut-200 px-3 py-1 text-xs font-semibold text-prod-primary-content hover:bg-coconut-100" onclick={e => openModal(e.currentTarget)}>
          {notice.labels.more}
        </button>
        <button type="button" aria-label={notice.labels.closeBanner} class="inline-flex size-7 items-center justify-center rounded-full text-prod-primary/85 hover:bg-prod-base-100/60" onclick={dismissBanner}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="size-4" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
        </button>
      </div>
    </div>
  </div>
{/if}

{#if open}
  <div
    use:portal
    bind:this={dialogEl}
    role="dialog"
    aria-modal="true"
    aria-labelledby="welcome-modal-title"
    aria-describedby="welcome-modal-description"
    tabindex="-1"
    class="prod-backdrop-in fixed inset-0 z-50 h-screen w-screen overflow-auto bg-prod-base-100/70 font-inter backdrop-blur-xl"
    onclick={(e) => { if (e.target === e.currentTarget) closeModal() }}
    onkeydown={(e) => { if (e.key === 'Escape') closeModal() }}
  >
    <section class="prod-modal-in on-cream relative mx-auto my-4 flex min-h-[92vh] w-[92%] max-w-4xl flex-col items-center justify-between overflow-hidden rounded-xl bg-prod-primary/[0.98] px-3 py-4 text-sm text-prod-base-100 shadow-2xl ring-2 ring-prod-primary ring-offset-2 ring-offset-prod-accent sm:rounded-3xl sm:p-7 sm:text-base md:my-8">
      <header class="relative z-10 flex w-full items-center justify-between">
        {#if !notice.hidePhone}
          <a href={notice.phoneHref} aria-label={notice.callAria} class="hidden text-xs font-bold tabular-nums text-prod-primary-content hover:text-prod-accent sm:inline">{notice.phone}</a>
        {/if}
        <button bind:this={closeBtn} type="button" aria-label={notice.labels.close} class="ml-auto flex items-center gap-2 hover:underline" onclick={closeModal}>
          <span class="hidden text-sm md:inline">{notice.labels.closeShort}</span>
          <span class="grid size-9 place-items-center rounded border border-prod-base-200/35 bg-prod-base-100/10 text-prod-base-200">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="size-5" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
          </span>
        </button>
      </header>

      <div class="relative z-10 flex w-full flex-1 flex-col items-center justify-center gap-5 text-center">
        {#if notice.showFeatured}
          <h2 id="welcome-modal-title" class="font-cinzel text-lg font-bold md:text-2xl">{notice.title}</h2>
          <article id="welcome-modal-description" class="w-full max-w-[660px] space-y-4 px-2 text-left">
            {#each notice.featuredItems as item (item.id)}
              <div class="rounded-xl border border-prod-base-200/20 bg-white/55 p-4">
                <button type="button" aria-expanded={expandedId === item.id} aria-controls={`featured-panel-${item.id}`} class="flex w-full items-center justify-between gap-2 text-left font-cinzel text-lg font-bold" onclick={() => { expandedId = expandedId === item.id ? null : item.id }}>
                  <span>{item.name} <span class="pl-2 font-cinzel-deco text-sm opacity-80">{item.priceLabel}</span></span>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class={`size-5 shrink-0 transition-transform ${expandedId === item.id ? 'rotate-180' : ''}`} aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
                </button>
                {#if expandedId === item.id}
                  <div id={`featured-panel-${item.id}`} class="mt-3 space-y-2 text-sm sm:text-base">
                    <p>{item.baseText}</p>
                    {#if item.baked}<p><b>{notice.labels.baked}</b>: {item.baked}.</p>{/if}
                    {#if item.afterBaking}<p><b>{notice.labels.afterBaking}</b>: {item.afterBaking}.</p>{/if}
                    {#if item.imageUrl}<img src={item.imageUrl} alt={item.imageAlt} width="640" height="360" loading="lazy" class="mt-3 aspect-video w-full max-w-md rounded-lg object-cover" />{/if}
                  </div>
                {/if}
              </div>
            {/each}
          </article>
        {:else}
          <article id="welcome-modal-description" class="flex w-full max-w-2xl flex-col items-center gap-3 rounded-2xl border-8 border-double border-prod-base-300/50 p-6 md:p-10">
            <h2 id="welcome-modal-title" class="font-cinzel text-lg font-bold uppercase text-prod-accent underline underline-offset-4 md:text-2xl">{notice.title}</h2>
            {#each notice.paragraphs as p, i (i)}<p class="text-base md:text-lg">{p}</p>{/each}
            {#if notice.imageUrl}<img src={notice.imageUrl} alt="" width="640" height="360" loading="lazy" class="mt-2 max-h-60 rounded-lg object-cover" />{/if}
          </article>
        {/if}

        <div class="mt-2 flex w-full max-w-2xl flex-col items-center justify-center gap-3 px-4 sm:flex-row md:gap-8">
          {#if !notice.showFeatured && notice.ctas.length}
            {#each notice.ctas as cta (`${cta.href}-${cta.label}`)}
              <a href={cta.href} class={`flex w-full items-center justify-center rounded-full px-5 py-3 text-xs font-semibold uppercase tracking-wide transition hover:scale-105 sm:w-52 ${cta.variant === 'primary' ? 'bg-prod-accent text-prod-primary' : 'border border-prod-neutral bg-prod-primary text-prod-primary-content'}`} onclick={() => closeModal()}>{cta.label}</a>
            {/each}
          {:else}
            <a href={notice.labels.findUsHref} class="flex w-full items-center justify-center rounded-full border border-prod-neutral bg-prod-primary px-5 py-3 text-xs font-semibold uppercase tracking-wide text-prod-primary-content sm:w-52" onclick={() => closeModal()}>{notice.labels.whereTop} {notice.labels.whereBottom}</a>
            <a href={notice.labels.menuHref} class="flex w-full items-center justify-center rounded-full bg-prod-accent px-5 py-3 text-xs font-semibold uppercase tracking-wide text-prod-primary sm:w-52" onclick={() => closeModal()}>{notice.labels.menu} {notice.menuName}</a>
          {/if}
        </div>
      </div>

      <img src="/brand/logo.svg" alt="" width="144" height="68" loading="lazy" class="h-auto w-24 opacity-75 invert md:w-32" />
    </section>
  </div>
{/if}
