import { addDays, isoDateInParis, isoWeekday } from '../../shared/domain/dates'
import { readEnv } from '../utils/env'

const DEFAULT_DAYS = 7
const MAX_DAYS = 90
const POSTHOG_TIMEOUT_MS = 8000

export interface AnalyticsSummary {
  source: 'posthog' | 'demo'
  days: number
  pageviews: number
  visitors: number
  callClicks: number
  menuViews: number
  topPages: { path: string, views: number }[]
  daily: { date: string, pageviews: number, callClicks: number }[]
}

/** Exécute une requête HogQL et rend ses lignes ; échoue si PostHog ne répond pas. */
export type AnalyticsQuery = (hogql: string) => Promise<unknown[][]>

/** `null` tant que `POSTHOG_PERSONAL_API_KEY` et `POSTHOG_PROJECT_ID` (ou alias `NUXT_*`) ne sont pas définis */
export function posthogQuery({ personalApiKey, projectId, host }: { personalApiKey: string, projectId: string | number, host: string }): AnalyticsQuery | null {
  if (!personalApiKey || !projectId) return null
  return async (hogql) => {
    const response = await fetch(`${host}/api/projects/${projectId}/query/`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${personalApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ query: { kind: 'HogQLQuery', query: hogql } }),
      signal: AbortSignal.timeout(POSTHOG_TIMEOUT_MS),
    })
    if (!response.ok) throw new Error(`PostHog HTTP ${response.status}`)
    const data = await response.json() as { results: unknown[][] }
    return data.results
  }
}

/** Audience des derniers jours (1 à 90). PostHog absent ou en panne : démonstration, marquée comme telle. */
export async function analyticsSummary(
  days = DEFAULT_DAYS,
  { query = posthogQuery(readEnv().posthog), now = Date.now }: { query?: AnalyticsQuery | null, now?: () => number } = {},
): Promise<AnalyticsSummary> {
  const safeDays = boundedDays(days)
  if (query) {
    try {
      return await fromPosthog(query, safeDays)
    }
    catch (error) {
      console.error('[analytics] PostHog indisponible, données de démo', error)
    }
  }
  return demo(safeDays, isoDateInParis(new Date(now())))
}

/** Entier sûr : la valeur entre telle quelle dans les requêtes */
function boundedDays(days: number): number {
  return Number.isFinite(days) ? Math.min(MAX_DAYS, Math.max(1, Math.trunc(days))) : DEFAULT_DAYS
}

async function fromPosthog(query: AnalyticsQuery, days: number): Promise<AnalyticsSummary> {
  const since = `now() - interval ${days} day`
  const [totals, top, daily] = await Promise.all([
    query(`select countIf(event = '$pageview'), count(distinct if(event = '$pageview', distinct_id, null)), countIf(event = 'call_clicked'), countIf(event = '$pageview' and properties.$pathname like '%/la-carte%') from events where timestamp > ${since}`),
    query(`select properties.$pathname as path, count() as views from events where event = '$pageview' and timestamp > ${since} group by path order by views desc limit 6`),
    query(`select toDate(timestamp) as d, countIf(event = '$pageview'), countIf(event = 'call_clicked') from events where timestamp > ${since} group by d order by d`),
  ])
  const [pageviews = 0, visitors = 0, callClicks = 0, menuViews = 0] = (totals[0] ?? []).map(Number)
  return {
    source: 'posthog',
    days,
    pageviews,
    visitors,
    callClicks,
    menuViews,
    topPages: top.map(([path, views]) => ({ path: String(path), views: Number(views) })),
    daily: daily.map(([date, pv, calls]) => ({ date: String(date), pageviews: Number(pv), callClicks: Number(calls) })),
  }
}

function demo(days: number, today: string): AnalyticsSummary {
  const daily = Array.from({ length: days }, (_, i) => {
    const date = addDays(today, i - days + 1)
    const weekend = isoWeekday(date) >= 5
    return { date, pageviews: weekend ? 140 + i * 3 : 70 + i * 2, callClicks: weekend ? 18 : 7 }
  })
  const pageviews = daily.reduce((n, d) => n + d.pageviews, 0)
  return {
    source: 'demo',
    days,
    pageviews,
    visitors: Math.round(pageviews * 0.62),
    callClicks: daily.reduce((n, d) => n + d.callClicks, 0),
    menuViews: Math.round(pageviews * 0.41),
    topPages: [
      { path: '/', views: Math.round(pageviews * 0.45) },
      { path: '/la-carte', views: Math.round(pageviews * 0.33) },
      { path: '/nous-trouver', views: Math.round(pageviews * 0.17) },
    ],
    daily,
  }
}
