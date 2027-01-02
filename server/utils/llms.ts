import type { H3Event } from 'h3'
import type { Locale } from '../../shared/domain/constants'
import { LLMS_TXT_DISABLED, NOINDEX_ROBOTS_HEADER } from '../../shared/domain/indexation'
import { loadPublicSnapshot } from '../services/catalog'
import { llmsTxt } from '../services/seo'
import type { Database } from './db'
import { readyDb } from './db-ready'
import { type AppEnv, readEnv } from './env'

/** Construit la réponse HTTP de `/llms.txt` et `/<locale>/llms.txt` sans dépendance Nitro. */
export async function buildLlmsResponse(
  locale: Locale,
  origin: string,
  { env = readEnv(), getDb = readyDb }: { env?: AppEnv, getDb?: () => Promise<Database> } = {},
): Promise<Response> {
  const headers = new Headers({ 'Content-Type': 'text/plain; charset=utf-8' })
  if (!env.siteLive) {
    headers.set('Cache-Control', 'no-store')
    headers.set('X-Robots-Tag', NOINDEX_ROBOTS_HEADER)
    return new Response(LLMS_TXT_DISABLED, { status: 200, headers })
  }
  const snap = await loadPublicSnapshot(await getDb())
  headers.set('Cache-Control', 'public, max-age=0, s-maxage=600')
  return new Response(llmsTxt(snap, env.siteUrl || origin, locale), { status: 200, headers })
}

/** Adaptateur H3 conservé jusqu'au retrait de Nuxt (#96). */
export async function sendLlmsTxt(event: H3Event, locale: Locale) {
  setResponseHeader(event, 'Content-Type', 'text/plain; charset=utf-8')
  const siteConfig = getSiteConfig(event)
  const env = readEnv()
  if (!env.siteLive || !siteConfig.indexable) {
    setResponseHeader(event, 'Cache-Control', 'no-store')
    setResponseHeader(event, 'X-Robots-Tag', NOINDEX_ROBOTS_HEADER)
    return LLMS_TXT_DISABLED
  }
  const snap = await loadPublicSnapshot(await readyDb())
  setResponseHeader(event, 'Cache-Control', 'public, max-age=0, s-maxage=600')
  return llmsTxt(snap, siteConfig.url ?? getRequestURL(event).origin, locale)
}
