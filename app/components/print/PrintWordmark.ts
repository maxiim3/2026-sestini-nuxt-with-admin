import { computed, defineComponent, h, type PropType } from 'vue'
import wordmarkSvg from '~~/public/brand/wordmark.svg?raw'
import { DEFAULT_BRAND } from '~~/shared/domain/brand'
import type { PrintTheme } from '~~/shared/domain/print'

/**
 * Logotype « Mich Pizza » (SVG issu de Figma), couleur de l'encre du thème.
 */
export default defineComponent({
  name: 'PrintWordmark',
  props: { theme: { type: String as PropType<PrintTheme>, required: true } },
  setup(props) {
    const svg = computed(() => props.theme === 'sombre' ? wordmarkSvg : wordmarkSvg.replaceAll('#F9EFD9', '#0E1011'))
    return () => h('span', { 'class': 'pr-svg', 'role': 'img', 'aria-label': DEFAULT_BRAND.name, 'innerHTML': svg.value })
  },
})
