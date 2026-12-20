export interface BrandDefaults {
  readonly name: string
  readonly shortName: string
  readonly tagline: string
  readonly siteUrl: string
  readonly domain: string
  readonly mailFromAddress: string
  readonly mailFrom: string
}

export interface BrandInfo {
  name: string
  shortName: string
  tagline: string
}

/** Identité de marque et valeurs par défaut centralisées (socle du futur module #51). */
export const DEFAULT_BRAND: BrandDefaults = {
  name: 'Mich Pizza',
  shortName: 'Mich',
  tagline: 'La pizza au feu de bois',
  siteUrl: 'https://www.mich-pizza.fr',
  domain: 'www.mich-pizza.fr',
  mailFromAddress: 'atelier@mich-pizza.fr',
  mailFrom: 'Mich Pizza <atelier@mich-pizza.fr>',
} as const

/** Résout l'identité de marque depuis les réglages (`site.brand`) avec repli sur `DEFAULT_BRAND`. */
export function resolveBrand(settings?: Record<string, unknown>): BrandInfo {
  const brand = (settings?.['site.brand'] ?? {}) as Partial<BrandInfo>
  return {
    name: brand.name || DEFAULT_BRAND.name,
    shortName: brand.shortName || DEFAULT_BRAND.shortName,
    tagline: brand.tagline || DEFAULT_BRAND.tagline,
  }
}

/** URL canonique du site, pilotée par `NUXT_SITE_URL` (sans slash final). */
export function resolveSiteUrl(env?: Record<string, string | undefined>): string {
  const raw = env?.NUXT_SITE_URL?.trim()
  if (!raw) return DEFAULT_BRAND.siteUrl
  return raw.replace(/\/+$/, '')
}

/** Expéditeur Resend, piloté par `NUXT_RESEND_FROM`. */
export function resolveMailFrom(env?: Record<string, string | undefined>): string {
  const raw = env?.NUXT_RESEND_FROM?.trim()
  return raw || DEFAULT_BRAND.mailFrom
}
