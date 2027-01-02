export interface BrandDefaults {
  readonly name: string
  readonly shortName: string
  readonly tagline: string
  readonly siteUrl: string
  readonly domain: string
  readonly mailFromAddress: string
  readonly mailFrom: string
}

/** Identité de marque par défaut, aussi lue au build (`astro.config.mjs`) ; les réglages en base priment (`settings.ts`). */
export const DEFAULT_BRAND: BrandDefaults = {
  name: 'Mich Pizza',
  shortName: 'Mich',
  tagline: 'La pizza au feu de bois',
  siteUrl: 'https://www.mich-pizza.fr',
  domain: 'www.mich-pizza.fr',
  mailFromAddress: 'atelier@mich-pizza.fr',
  mailFrom: 'Mich Pizza <atelier@mich-pizza.fr>',
} as const

/** URL canonique du site, pilotée par `SITE_URL` (repli `NUXT_SITE_URL`, sans slash final). */
export function resolveSiteUrl(env?: Record<string, string | undefined>): string {
  const raw = env?.SITE_URL?.trim() || env?.NUXT_SITE_URL?.trim()
  if (!raw) return DEFAULT_BRAND.siteUrl
  return raw.replace(/\/+$/, '')
}

/** Expéditeur Resend, piloté par `RESEND_FROM` (repli `NUXT_RESEND_FROM`). */
export function resolveMailFrom(env?: Record<string, string | undefined>): string {
  const raw = env?.RESEND_FROM?.trim() || env?.NUXT_RESEND_FROM?.trim()
  return raw || DEFAULT_BRAND.mailFrom
}
