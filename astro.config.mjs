import node from '@astrojs/node'
import svelte from '@astrojs/svelte'
import vercel from '@astrojs/vercel'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'astro/config'
import { resolveSiteUrl } from './shared/domain/brand'

const isVercel = Boolean(process.env.VERCEL)

export default defineConfig({
  srcDir: './src',
  site: resolveSiteUrl(process.env),
  output: 'server',
  build: {
    inlineStylesheets: 'always',
  },
  adapter: isVercel
    ? vercel({
        isr: {
          expiration: 60,
          bypassToken: process.env.ISR_BYPASS_TOKEN,
          exclude: [
            /^\/api\/.+/,
            /^\/mcp(\/.*)?$/,
            /^\/print(\/.*)?$/,
            /^\/atelier(\/.*)?$/,
            /^\/jeu(\/.*)?$/,
            /^\/confirmer(\/.*)?$/,
            /^\/gain(\/.*)?$/,
            /^\/reglement-jeu(\/.*)?$/,
          ],
        },
      })
    : node({ mode: 'standalone' }),
  integrations: [svelte()],
  vite: {
    plugins: [tailwindcss()],
    ssr: {
      external: ['@libsql/client'],
    },
  },
})
