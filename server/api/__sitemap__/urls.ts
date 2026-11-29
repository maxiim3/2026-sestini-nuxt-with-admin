import { getCityPages } from '../../../shared/domain/city'
import { loadPublicSnapshot } from '../../services/catalog'

export default defineSitemapEventHandler(async () => {
  const snap = await loadPublicSnapshot(await readyDb())
  const lastmod = snap.generatedAt
  return getCityPages(snap)
    .filter(page => page.days.length > 0)
    .map(page => ({
      loc: `/${page.slug}`,
      _sitemap: 'fr-FR',
      lastmod,
    }))
})
