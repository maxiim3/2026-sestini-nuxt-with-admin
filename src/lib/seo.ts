import { DEFAULT_LOCALE, LANGUAGE_TAGS, type Locale, LOCALES } from '../../shared/domain/constants'
import { type PageRouteKey, ROUTE_SLUGS } from './i18n'

export type OgKind = 'home' | 'carte' | 'nous-trouver' | 'city' | 'editorial'

export interface HreflangLink {
  hreflang: string
  href: string
}

export interface SeoMeta {
  title: string
  description: string
  canonical: string
  ogUrl: string
  ogImage: string
  ogSiteName: string
  ogLocale: string
  robots?: string
  hreflangs: HreflangLink[]
  jsonLd: Record<string, unknown>[]
}

export function buildHreflangs(siteUrl: string, pathname: string, routeKey: PageRouteKey | null): HreflangLink[] {
  if (routeKey) {
    return [
      ...LOCALES.map(locale => ({
        hreflang: locale,
        href: `${siteUrl}${ROUTE_SLUGS[locale][routeKey]}`,
      })),
      ...LOCALES.map(locale => ({
        hreflang: LANGUAGE_TAGS[locale],
        href: `${siteUrl}${ROUTE_SLUGS[locale][routeKey]}`,
      })),
      {
        hreflang: 'x-default',
        href: `${siteUrl}${ROUTE_SLUGS[DEFAULT_LOCALE][routeKey]}`,
      },
    ]
  }

  const href = `${siteUrl}${pathname}`
  return [
    { hreflang: 'fr', href },
    { hreflang: 'fr-FR', href },
    { hreflang: 'x-default', href },
  ]
}

export function buildSeoMeta(params: {
  siteUrl: string
  brandName: string
  locale: Locale
  pathname: string
  routeKey: PageRouteKey | null
  title: string
  description: string
  og: OgKind
  robots?: string
  jsonLd?: Record<string, unknown>[]
}): SeoMeta {
  const siteUrl = params.siteUrl.replace(/\/+$/, '')
  const canonical = `${siteUrl}${params.pathname === '/' ? '/' : params.pathname}`
  const isFrOnlyOg = params.og === 'city' || params.og === 'editorial'
  const ogSlug = isFrOnlyOg ? 'home' : params.og
  const ogLang = isFrOnlyOg ? 'fr' : params.locale

  return {
    title: params.title,
    description: params.description,
    canonical,
    ogUrl: canonical,
    ogImage: `${siteUrl}/og/${ogSlug}-${ogLang}.jpg`,
    ogSiteName: params.brandName,
    ogLocale: LANGUAGE_TAGS[params.locale].replace('-', '_'),
    robots: params.robots,
    hreflangs: buildHreflangs(siteUrl, params.pathname === '/' ? '/' : params.pathname, params.routeKey),
    jsonLd: params.jsonLd ?? [],
  }
}

export function serializeJsonLd(payload: Record<string, unknown>): string {
  return JSON.stringify(payload).replace(/</g, '\\u003c')
}
