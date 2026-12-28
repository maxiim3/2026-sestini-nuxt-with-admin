import { getCityPageBySlug } from '../../../shared/domain/city'
import { DEFAULT_LOCALE, LOCALES } from '../../../shared/domain/constants'
import { loadPublicSnapshot } from '../../services/catalog'
import { cityPageJsonLd, menuJsonLd, restaurantJsonLd } from '../../services/seo'

export default defineEventHandler(async (event) => {
  const snap = await loadPublicSnapshot(await readyDb())
  const siteUrl = getSiteConfig(event).url ?? getRequestURL(event).origin
  setResponseHeader(event, 'Cache-Control', 'public, max-age=0, s-maxage=300')

  const { type, slug, locale } = getQuery(event) as { type?: string, slug?: string, locale?: string }
  if (type === 'city' && slug) {
    const page = getCityPageBySlug(slug, snap)
    if (!page) throw createError({ statusCode: 404, message: 'Commune introuvable' })
    return { city: cityPageJsonLd(page, snap, siteUrl) }
  }

  return { restaurant: restaurantJsonLd(snap, siteUrl), menu: menuJsonLd(snap, siteUrl, LOCALES.find(l => l === locale) ?? DEFAULT_LOCALE) }
})
