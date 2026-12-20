import { isSiteLive, LLMS_TXT_DISABLED, NOINDEX_ROBOTS_HEADER } from '../../shared/domain/indexation'
import { loadPublicSnapshot } from '../services/catalog'
import { llmsTxt } from '../services/seo'

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Content-Type', 'text/plain; charset=utf-8')
  const siteConfig = getSiteConfig(event)
  if (!isSiteLive(process.env) || !siteConfig.indexable) {
    setResponseHeader(event, 'Cache-Control', 'no-store')
    setResponseHeader(event, 'X-Robots-Tag', NOINDEX_ROBOTS_HEADER)
    return LLMS_TXT_DISABLED
  }
  const snap = await loadPublicSnapshot(await readyDb())
  setResponseHeader(event, 'Cache-Control', 'public, max-age=0, s-maxage=600')
  if (snap.generatedAt) {
    setResponseHeader(event, 'Last-Modified', new Date(snap.generatedAt).toUTCString())
  }
  return llmsTxt(snap, siteConfig.url ?? getRequestURL(event).origin)
})
