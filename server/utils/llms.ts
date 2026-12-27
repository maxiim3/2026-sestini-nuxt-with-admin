import type { H3Event } from 'h3'
import type { Locale } from '../../shared/domain/constants'
import { isSiteLive, LLMS_TXT_DISABLED, NOINDEX_ROBOTS_HEADER } from '../../shared/domain/indexation'
import { llmsTxt } from '../services/seo'

/** Réponse de `/llms.txt` et de `/en/llms.txt`, `/es/llms.txt`, `/it/llms.txt` */
export async function sendLlmsTxt(event: H3Event, locale: Locale) {
  setResponseHeader(event, 'Content-Type', 'text/plain; charset=utf-8')
  const siteConfig = getSiteConfig(event)
  if (!isSiteLive(process.env) || !siteConfig.indexable) {
    setNoStore(event)
    setResponseHeader(event, 'X-Robots-Tag', NOINDEX_ROBOTS_HEADER)
    return LLMS_TXT_DISABLED
  }
  setPublicCache(event)
  const snap = await readPublicSnapshot()
  return llmsTxt(snap, siteConfig.url ?? getRequestURL(event).origin, locale)
}
