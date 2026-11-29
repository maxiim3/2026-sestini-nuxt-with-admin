import { getCityPageBySlug } from '../../../shared/domain/city'
import { loadPublicSnapshot } from '../../services/catalog'
import { cityPageJsonLd, menuJsonLd, restaurantJsonLd } from '../../services/seo'

export default defineEventHandler(async (event) => {
  const snap = await loadPublicSnapshot(await readyDb())
  const siteUrl = getSiteConfig(event).url ?? getRequestURL(event).origin
  setResponseHeader(event, 'Cache-Control', 'public, max-age=0, s-maxage=300')

  const { type, slug } = getQuery(event) as { type?: string, slug?: string }
  if (type === 'city' && slug) {
    const page = getCityPageBySlug(slug, snap)
    if (!page) throw createError({ statusCode: 404, message: 'Commune introuvable' })
    return { city: cityPageJsonLd(page, snap, siteUrl) }
  }

  return { restaurant: restaurantJsonLd(snap, siteUrl), menu: menuJsonLd(snap, siteUrl) }
})
