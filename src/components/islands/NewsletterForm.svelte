<script lang="ts">
  interface Props {
    locale: string
    labels: {
      title: string
      text: string
      label: string
      placeholder: string
      sending: string
      submit: string
      success: string
      error: string
    }
  }

  let { locale, labels }: Props = $props()

  let email = $state('')
  let honey = $state('')
  let status = $state<'idle' | 'loading' | 'success' | 'error'>('idle')
  let errorMessage = $state('')

  async function subscribe(e: SubmitEvent) {
    e.preventDefault()
    if (!email.trim() || status === 'loading') return
    status = 'loading'
    errorMessage = ''
    try {
      const response = await fetch('/api/public/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          website: honey,
          source: 'prod-home',
          locale,
        }),
      })
      if (!response.ok) throw new Error(`HTTP_${response.status}`)
      status = 'success'
      email = ''
    }
    catch {
      status = 'error'
      errorMessage = labels.error
    }
  }
</script>

<div class="mt-4 w-full max-w-md rounded-xl border border-prod-base-300/35 bg-white/70 p-5 text-left shadow-sm">
  <p class="font-cinzel text-xs font-semibold uppercase tracking-wide text-prod-accent">
    {labels.title}
  </p>
  <p class="mt-1 text-xs text-prod-primary-content/85 sm:text-sm">
    {labels.text}
  </p>

  <form
    class="mt-3 flex flex-col gap-2 sm:flex-row"
    onsubmit={subscribe}
  >
    <input
      bind:value={honey}
      type="text"
      name="website"
      tabindex="-1"
      autocomplete="off"
      aria-hidden="true"
      class="hidden"
    />
    <label for="prod-newsletter-email" class="sr-only">{labels.label}</label>
    <input
      id="prod-newsletter-email"
      bind:value={email}
      type="email"
      required
      placeholder={labels.placeholder}
      aria-invalid={status === 'error' ? 'true' : undefined}
      aria-describedby={status === 'error' ? 'prod-newsletter-error' : undefined}
      class="min-h-[42px] flex-1 rounded-full border border-prod-base-300/50 bg-prod-primary px-4 py-2 text-sm text-prod-primary-content placeholder:text-woodsmoke-600 focus:border-prod-accent"
    />
    <button
      type="submit"
      disabled={status === 'loading'}
      class="min-h-[42px] rounded-full bg-prod-base-100 px-5 py-2 text-xs font-semibold uppercase tracking-wide text-prod-primary transition hover:opacity-90 disabled:opacity-50"
    >
      {status === 'loading' ? labels.sending : labels.submit}
    </button>
  </form>

  <div role="status">
    {#if status === 'success'}
      <p class="mt-2 text-xs font-medium text-prod-secondary">{labels.success}</p>
    {/if}
  </div>
  {#if status === 'error'}
    <p
      id="prod-newsletter-error"
      role="alert"
      class="mt-2 text-xs font-medium text-red-800"
    >
      {errorMessage}
    </p>
  {/if}
</div>
