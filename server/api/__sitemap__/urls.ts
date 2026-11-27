import { getCityPages } from '../../../shared/domain/city'
import { loadPublicSnapshot } from '../../services/catalog'

export default defineSitemapEventHandler(async () => {
  const snap = await loadPublicSnapshot(await readyDb())
  return getCityPages(snap).map(page => ({
    loc: `/${page.slug}`,
    changefreq: 'weekly' as const,
    priority: 0.85,
  }))
})
