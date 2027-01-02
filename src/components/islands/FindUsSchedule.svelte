<script lang="ts">
  import { onMount } from 'svelte'
  import { directionsUrl, osmEmbedUrl } from '../../lib/format'

  interface RegularDayDto {
    daySlug: string
    dayName: string
    city: string
    openingLabel: string
    location: { id: string, name: string, address: string, zip: string, lat: number, lng: number }
  }

  interface UpcomingDayDto {
    date: string
    dateLabel: string
    openingLabel: string
    city: string
    citySlug: string
    locationName: string
    address: string
    exceptionNote: string | null
  }

  interface Props {
    regularDays: RegularDayDto[]
    upcomingDays: UpcomingDayDto[]
    initialDaySlug: string
    hideActions: boolean
    phone: string
    phoneHref: string
    labels: {
      selectDay: string
      openDays: string
      daySelectedPrefix: string
      dayChoicePrefix: string
      fromStartPrefix: string
      call: string
      itinerary: string
      mapsHint: string
      mapTitlePrefix: string
      loadMap: string
      mapHint: string
      weekHours: string
      dayFromPrefix: string
      more: string
      less: string
    }
  }

  let { regularDays, upcomingDays, initialDaySlug, hideActions, phone, phoneHref, labels }: Props = $props()

  let selectedSlug = $state('')
  let showExtended = $state(false)
  let mapLoaded = $state(false)

  $effect(() => {
    if (!selectedSlug && initialDaySlug) selectedSlug = initialDaySlug
  })

  onMount(() => {
    const queryDay = new URLSearchParams(window.location.search).get('day')
    if (queryDay && regularDays.some(d => d.daySlug === queryDay)) selectedSlug = queryDay
  })

  const selectedDay = $derived(regularDays.find(d => d.daySlug === selectedSlug) ?? regularDays[0] ?? null)
  const listedDays = $derived(showExtended ? upcomingDays : upcomingDays.slice(0, 5))

  function selectDay(daySlug: string) {
    selectedSlug = daySlug
    const url = new URL(window.location.href)
    url.searchParams.set('day', daySlug)
    window.history.replaceState(null, '', url.toString())
  }
</script>

<article class="flex w-full max-w-4xl flex-col items-center gap-6">
  <p class="text-center text-xs">{labels.selectDay}</p>

  <section aria-label={labels.openDays} class="mx-2 flex flex-wrap items-center justify-center gap-3 sm:gap-4">
    {#each regularDays as item, idx (item.daySlug)}
      {@const isSelected = selectedDay?.daySlug === item.daySlug}
      <button
        type="button"
        aria-pressed={isSelected}
        aria-label={isSelected ? labels.daySelectedPrefix.replace('{day}', item.dayName) : labels.dayChoicePrefix.replace('{day}', item.dayName)}
        class={`prod-pop select-none rounded-lg border border-prod-base-100 px-3 py-2 text-sm font-semibold uppercase transition-colors xs:text-base md:text-lg ${isSelected ? 'cursor-default bg-prod-base-100 text-prod-primary' : 'bg-transparent text-prod-base-100 hover:bg-prod-base-200 hover:text-prod-primary'}`}
        style={`animation-delay: ${idx * 60}ms`}
        data-track="location_day_selected"
        data-track-day={item.daySlug}
        onclick={() => selectDay(item.daySlug)}
      >{item.dayName}</button>
    {/each}
  </section>

  {#if selectedDay}
    <ul class="w-full max-w-2xl border-y border-neutral-800 py-4 text-center text-base uppercase md:text-lg">
      {#if selectedDay.location.name}
        <li class="font-semibold">{selectedDay.location.name}</li>
      {/if}
      <li>{selectedDay.location.address}</li>
      <li>{selectedDay.location.zip} {selectedDay.city}</li>
      <li class="mt-1 font-semibold text-prod-accent">{labels.fromStartPrefix.replace('{time}', selectedDay.openingLabel)}</li>
    </ul>

    {#if !hideActions}
      <div class="flex w-full flex-col items-center justify-center gap-3 md:w-auto md:flex-row">
        <a
          href={phoneHref}
          class="mx-auto flex w-full max-w-sm items-center justify-center gap-2 rounded-full bg-prod-warning px-3 py-2 text-xs font-semibold uppercase leading-tight tracking-wide text-prod-primary transition duration-150 hover:scale-105 hover:shadow-lg hover:shadow-prod-accent/60 md:mx-0 md:w-44"
          data-track="call_clicked"
          data-track-placement="nous-trouver"
          data-track-source="nous-trouver"
        >
          <span aria-hidden="true" class="flex size-9 shrink-0 items-center justify-center rounded-full bg-prod-primary text-prod-warning">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="size-5"><path d="M22 16.9v3a2 2 0 0 1-2.2 2A19.8 19.8 0 0 1 11.2 19a19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7A2 2 0 0 1 22 16.9z" /></svg>
          </span>
          <span class="text-left leading-tight">{labels.call}<br />{phone}</span>
        </a>

        <a
          href={directionsUrl(selectedDay.location)}
          target="_blank"
          rel="noopener noreferrer"
          class="mx-auto flex w-full max-w-sm items-center justify-center gap-2 rounded-full bg-prod-neutral px-3 py-2 text-xs font-semibold uppercase leading-tight tracking-wide text-prod-primary opacity-90 transition duration-150 hover:scale-105 hover:opacity-100 hover:shadow-lg hover:shadow-prod-accent/60 md:mx-0 md:w-44"
          data-track="maps_clicked"
          data-track-placement="nous-trouver"
          data-track-source="nous-trouver"
          data-track-city={selectedDay.city}
        >
          <span aria-hidden="true" class="flex size-9 shrink-0 items-center justify-center rounded-full bg-prod-primary text-prod-primary-content">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="size-5"><polygon points="3 11 22 2 13 21 11 13 3 11" /></svg>
          </span>
          <span class="text-left leading-tight">{labels.itinerary}<br />Google Maps</span>
        </a>
      </div>

      <p class="text-center text-xs">{labels.mapsHint}</p>
    {/if}

    <div class="relative aspect-square w-full max-w-4xl overflow-hidden rounded-lg border border-prod-base-100/25 bg-[#161514] md:aspect-[16/10]">
      {#if mapLoaded}
        <iframe
          src={osmEmbedUrl(selectedDay.location)}
          title={labels.mapTitlePrefix.replace('{place}', selectedDay.city)}
          class="size-full border-0"
          loading="lazy"
        ></iframe>
      {:else}
        <div class="flex size-full flex-col items-center justify-center gap-4 bg-[radial-gradient(circle_at_50%_38%,rgba(229,185,100,0.16),transparent_58%)] px-6 text-center text-prod-primary">
          <span class="grid size-14 place-items-center rounded-full border border-coconut-300/40 bg-prod-base-100/80 text-coconut-200">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true" class="size-7"><path d="M14.1 5.6a2 2 0 0 0 1.8 0L19.5 3.7A1 1 0 0 1 21 4.6v12.8a1 1 0 0 1-.6.9l-4.5 2.3a2 2 0 0 1-1.8 0l-4.2-2.1a2 2 0 0 0-1.8 0L4.5 20.3A1 1 0 0 1 3 19.4V6.6a1 1 0 0 1 .6-.9l4.5-2.3a2 2 0 0 1 1.8 0zM15 5.8v15M9 3.2v15" /></svg>
          </span>
          <div class="space-y-1">
            <p class="font-cinzel text-lg font-semibold uppercase text-coconut-200 md:text-xl">{selectedDay.city}</p>
            <p class="text-sm text-prod-primary/90">
              {selectedDay.location.name ? `${selectedDay.location.name} · ` : ''}{selectedDay.location.address}
            </p>
            <p class="text-xs text-prod-primary/80 tabular-nums">
              {selectedDay.location.lat.toFixed(4)}, {selectedDay.location.lng.toFixed(4)}
            </p>
          </div>
          <button
            type="button"
            class="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-coconut-200 px-5 py-2 text-xs font-semibold uppercase tracking-wide text-prod-base-100 transition hover:bg-coconut-100 active:scale-95"
            onclick={() => { mapLoaded = true }}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true" class="size-4"><path d="M20 10c0 5-5.5 10.2-7.4 11.8a1 1 0 0 1-1.2 0C9.5 20.2 4 15 4 10a8 8 0 0 1 16 0" /><circle cx="12" cy="10" r="3" /></svg>
            <span>{labels.loadMap}</span>
          </button>
          <p class="max-w-xs text-xs text-prod-primary/75">{labels.mapHint}</p>
        </div>
      {/if}
    </div>
  {/if}
</article>

<section aria-labelledby="horaires-semaine" class="mt-8 w-full max-w-xl text-center">
  <h2 id="horaires-semaine" class="mb-3 font-cinzel text-lg font-semibold uppercase md:text-xl">{labels.weekHours}</h2>
  <ol class="flex flex-col gap-2 text-sm md:text-base">
    {#each listedDays as d (d.date)}
      <li class="border-b border-prod-base-100/15 py-2">
        <span class="font-semibold capitalize">{d.dateLabel}</span>
        {' '}{labels.dayFromPrefix.replace('{time}', d.openingLabel)}{' '}
        <a href={`/${d.citySlug}`} class="font-medium underline-offset-4 hover:underline">{d.city}</a>
        {#if d.locationName}, {d.locationName}{/if}
        {#if d.address}, {d.address}{/if}
        {#if d.exceptionNote}
          <span class="ml-1 font-semibold text-prod-accent">({d.exceptionNote})</span>
        {/if}
      </li>
    {/each}
  </ol>

  {#if upcomingDays.length > 5}
    <button
      type="button"
      class="mt-4 inline-flex min-h-[40px] items-center rounded-full border border-prod-base-100/35 px-4 py-2 text-xs font-semibold uppercase tracking-wide transition hover:bg-prod-base-100 hover:text-prod-primary"
      onclick={() => { showExtended = !showExtended }}
    >{showExtended ? labels.less : labels.more}</button>
  {/if}
</section>
