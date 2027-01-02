// @ts-check
import withNuxt from './.nuxt/eslint.config.mjs'

export default withNuxt({
  // Outils d'agents installés tels quels et copies de travail : hors du code du projet
  ignores: ['.agents/**', '.claude/**', '.astro/**', 'dist/**'],
})
