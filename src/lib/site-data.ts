import { DOUGH_ALLERGENS, type Locale } from '../../shared/domain/constants'
import { loadPublicSnapshot, type PizzaView, type PublicSnapshot } from '../../server/services/catalog'
import { readyDb } from '../../server/utils/db-ready'
import { readEnv } from '../../server/utils/env'
import { formatPrice, localizeHref, t, tr } from './i18n'
import { plainParagraphs } from './format'
import type { SiteSettings } from '../../shared/domain/settings'

export type { PublicSnapshot, PizzaView }

export interface PublicSiteContext {
  snapshot: PublicSnapshot
  brand: SiteSettings['site.brand']
  contact: SiteSettings['site.contact'] & { phoneHref: string }
  features: SiteSettings['site.features']
  siteUrl: string
  posthogKey: string
  posthogHost: string
}

export async function getPublicSiteContext(): Promise<PublicSiteContext> {
  const env = readEnv()
  const db = await readyDb()
  const snapshot = await loadPublicSnapshot(db)
  return {
    snapshot,
    brand: snapshot.settings['site.brand'],
    contact: {
      ...snapshot.settings['site.contact'],
      phoneHref: `tel:${snapshot.settings.phoneE164}`,
    },
    features: snapshot.settings['site.features'],
    siteUrl: env.siteUrl,
    posthogKey: env.posthog.key,
    posthogHost: env.posthog.host,
  }
}

export interface PizzaCardDto {
  id: string
  slug: string
  name: string
  priceLabel: string
  cookedIngredients: string
  afterBaking: string
  extraAllergens: string
  tags: { vegetarian: boolean, meat: boolean, fish: boolean }
}

export function toPizzaCardDto(pizza: PizzaView, locale: Locale): PizzaCardDto {
  const avant = pizza.avant.map(i => tr(i, 'name', locale))
  const apres = pizza.apres.map(i => tr(i, 'name', locale))
  const extra = pizza.allergens
    .filter(a => !DOUGH_ALLERGENS.includes(a))
    .map(a => t(locale, `allergens.${a}`).toLowerCase())

  return {
    id: pizza.id,
    slug: pizza.slug,
    name: tr(pizza, 'name', locale),
    priceLabel: formatPrice(pizza.priceCents, locale),
    cookedIngredients: [tr(pizza, 'baseLabel', locale), ...avant].filter(Boolean).join(', '),
    afterBaking: apres.join(', '),
    extraAllergens: extra.join(', '),
    tags: pizza.tags,
  }
}

export interface NoticeFeaturedItemDto {
  id: string
  name: string
  priceLabel: string
  baseText: string
  baked: string
  afterBaking: string
  imageUrl: string | null
  imageAlt: string
}

export interface NoticeDto {
  storageKey: string
  isAnnouncement: boolean
  showFeatured: boolean
  bannerSummary: string
  title: string
  paragraphs: string[]
  imageUrl: string | null
  ctas: { label: string, href: string, variant: 'primary' | 'secondary' }[]
  featuredItems: NoticeFeaturedItemDto[]
  menuName: string
  labels: {
    current: string
    more: string
    closeBanner: string
    close: string
    closeShort: string
    baked: string
    afterBaking: string
    whereTop: string
    whereBottom: string
    menu: string
    menuHref: string
    findUsHref: string
  }
  brandName: string
  facebook: string
  instagram: string
  phone: string
  phoneHref: string
  callAria: string
  hidePhone: boolean
}

export function buildNoticeDto(ctx: PublicSiteContext, locale: Locale): NoticeDto | null {
  const { snapshot, brand, contact } = ctx
  const modal = snapshot.modal
  const featured = snapshot.featured
  const showFeatured = featured.length > 0 && (!modal || modal.kind === 'featured')
  const hasContent = showFeatured || Boolean(modal)
  if (!hasContent) return null

  const isAnnouncement = Boolean(modal && modal.kind !== 'featured')
  const storageKey = modal
    ? `mich:notice:${modal.id}:${modal.updatedAt}`
    : `mich:notice:pdm:${featured.map(f => f.id).join('-')}`

  let bannerSummary = ''
  if (showFeatured && featured[0]) {
    const firstName = tr(featured[0].pizza, 'name', locale)
    bannerSummary = featured.length > 1
      ? t(locale, 'notice.featuredMany', { name: firstName, count: featured.length - 1 })
      : t(locale, 'notice.featured', { name: firstName, price: formatPrice(featured[0].pizza.priceCents, locale) })
  }
  else if (modal) {
    bannerSummary = tr(modal, 'title', locale)
  }

  const featuredItems: NoticeFeaturedItemDto[] = showFeatured
    ? featured.map(item => ({
        id: item.id,
        name: tr(item.pizza, 'name', locale),
        priceLabel: formatPrice(item.pizza.priceCents, locale),
        baseText: t(locale, 'notice.base', { name: tr(item.pizza, 'baseLabel', locale) }),
        baked: item.pizza.avant.map(i => tr(i, 'name', locale)).join(', '),
        afterBaking: item.pizza.apres.map(i => tr(i, 'name', locale)).join(', '),
        imageUrl: item.pizza.imageUrl,
        imageAlt: tr(item.pizza, 'imageAlt', locale) || t(locale, 'notice.photo', { name: tr(item.pizza, 'name', locale) }),
      }))
    : []

  const title = showFeatured
    ? (featured.length > 1 ? t(locale, 'notice.featuredTitleMany') : t(locale, 'notice.featuredTitle'))
    : (modal ? tr(modal, 'title', locale) : '')

  const paragraphs = !showFeatured && modal ? plainParagraphs(tr(modal, 'body', locale)) : []
  const isClosed = Boolean(snapshot.closure)
  const ctas = !showFeatured && modal?.ctas?.length
    ? modal.ctas
        .filter(cta => !isClosed || (!cta.href.startsWith('tel:') && !cta.href.includes('google.com/maps')))
        .map(cta => ({
          label: cta.label,
          href: localizeHref(cta.href, locale),
          variant: (cta.variant === 'primary' ? 'primary' : 'secondary') as 'primary' | 'secondary',
        }))
    : []

  return {
    storageKey,
    isAnnouncement,
    showFeatured,
    bannerSummary,
    title,
    paragraphs,
    imageUrl: !showFeatured ? (modal?.imageUrl ?? null) : null,
    ctas,
    featuredItems,
    menuName: snapshot.menu ? tr(snapshot.menu, 'name', locale) : '',
    labels: {
      current: t(locale, 'notice.current'),
      more: t(locale, 'notice.more'),
      closeBanner: t(locale, 'notice.closeBanner'),
      close: t(locale, 'notice.close'),
      closeShort: t(locale, 'notice.closeShort'),
      baked: t(locale, 'notice.baked'),
      afterBaking: t(locale, 'notice.afterBaking'),
      whereTop: t(locale, 'notice.where.top'),
      whereBottom: t(locale, 'notice.where.bottom'),
      menu: t(locale, 'notice.menu'),
      menuHref: localizeHref('/la-carte', locale),
      findUsHref: localizeHref('/nous-trouver', locale),
    },
    brandName: brand.name,
    facebook: contact.facebook,
    instagram: contact.instagram,
    phone: contact.phone,
    phoneHref: contact.phoneHref,
    callAria: t(locale, 'nav.callBrand', { brand: brand.name, phone: contact.phone }),
    hidePhone: Boolean(snapshot.closure),
  }
}
