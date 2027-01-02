<script lang="ts">
  import { ICONS, SOCIAL_ICONS, type IconName, type SocialIconName } from '../../lib/icons'

  interface Props {
    name: IconName | SocialIconName
    class?: string
    social?: boolean
  }

  let { name, class: className = 'size-5', social = false }: Props = $props()
  const body = $derived(
    social
      ? SOCIAL_ICONS[name as SocialIconName]
      : ICONS[name as IconName],
  )
</script>

{#if social}
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
    class={className}
  >
    <!-- eslint-disable-next-line svelte/no-at-html-tags -->
    {@html body}
  </svg>
{:else}
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    class={className}
  >
    <!-- eslint-disable-next-line svelte/no-at-html-tags -->
    {@html body}
  </svg>
{/if}
