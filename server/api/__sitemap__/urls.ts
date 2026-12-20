import { getCityPages } from '../../../shared/domain/city'
import { isSiteLive } from '../../../shared/domain/indexation'
import { loadPublicSnapshot } from '../../services/catalog'

export default defineEventHandler(async (event) => {
  if (!isSiteLive(process.env) || !getSiteConfig(event).indexable) return []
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
