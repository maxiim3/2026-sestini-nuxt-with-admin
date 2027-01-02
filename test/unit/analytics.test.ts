import { afterEach, describe, expect, it, vi } from 'vitest'
import { type AnalyticsQuery, analyticsSummary, posthogQuery } from '../../server/services/analytics'

/** Dimanche 27 décembre 2026, 00 h 30 à Paris : encore samedi en UTC */
const now = () => Date.parse('2026-12-26T23:30:00Z')

/** PostHog simulé : répond selon la forme de la requête */
function posthog({ totals = [[120, 80, 9, 40]] as unknown[][] } = {}) {
  return vi.fn<AnalyticsQuery>(async (hogql) => {
    if (hogql.includes('group by path')) return [['/', 70], ['/la-carte', '40']]
    if (hogql.includes('group by d')) return [['2026-12-26', 50, 4], ['2026-12-27', '70', 5]]
    return totals
  })
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('audience PostHog', () => {
  it('met en forme les trois réponses', async () => {
    expect(await analyticsSummary(7, { query: posthog(), now })).toEqual({
      source: 'posthog',
      days: 7,
      pageviews: 120,
      visitors: 80,
      callClicks: 9,
      menuViews: 40,
      topPages: [{ path: '/', views: 70 }, { path: '/la-carte', views: 40 }],
      daily: [{ date: '2026-12-26', pageviews: 50, callClicks: 4 }, { date: '2026-12-27', pageviews: 70, callClicks: 5 }],
    })
  })

  it('compte zéro quand PostHog n’a encore aucun événement', async () => {
    expect(await analyticsSummary(7, { query: posthog({ totals: [] }), now }))
      .toMatchObject({ source: 'posthog', pageviews: 0, visitors: 0, callClicks: 0, menuViews: 0 })
  })

  it.each([
    [30, 30],
    [2.9, 2],
    [0, 1],
    [-5, 1],
    [5000, 90],
    [Number.NaN, 7],
    [Number.POSITIVE_INFINITY, 7],
    ['1 day) or 1=1 --' as unknown as number, 7],
  ])('ramène %s jours à %i, dans les requêtes comme dans le résultat', async (asked, days) => {
    const query = posthog()
    expect((await analyticsSummary(asked, { query, now })).days).toBe(days)
    expect(query).toHaveBeenCalledTimes(3)
    for (const [hogql] of query.mock.calls) expect(hogql).toContain(`now() - interval ${days} day`)
  })
})

describe('repli en démonstration', () => {
  it('donne une démonstration datée à l’heure de Paris sans configuration', async () => {
    const demo = await analyticsSummary(3, { query: null, now })
    expect(demo).toMatchObject({ source: 'demo', days: 3 })
    expect(demo.daily.map(d => d.date)).toEqual(['2026-12-25', '2026-12-26', '2026-12-27'])
    expect(await analyticsSummary(3, { query: null, now })).toEqual(demo)
  })

  it('borne aussi la démonstration', async () => {
    expect((await analyticsSummary(1e9, { query: null, now })).daily).toHaveLength(90)
  })

  it('bascule en démonstration si PostHog échoue ou répond n’importe quoi', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const demo = await analyticsSummary(7, { query: null, now })
    const down: AnalyticsQuery = () => Promise.reject(new Error('panne simulée'))
    const broken = (async () => undefined) as unknown as AnalyticsQuery
    expect(await analyticsSummary(7, { query: down, now })).toEqual(demo)
    expect(await analyticsSummary(7, { query: broken, now })).toEqual(demo)
    expect(log).toHaveBeenCalledTimes(2)
  })
})

describe('requête PostHog', () => {
  it('n’existe pas sans clé ou sans projet', () => {
    expect(posthogQuery({ personalApiKey: '', projectId: '1', host: 'https://ph.test' })).toBeNull()
    expect(posthogQuery({ personalApiKey: 'cle', projectId: '', host: 'https://ph.test' })).toBeNull()
  })

  it('interroge le projet configuré, avec une attente limitée', async () => {
    const fetch = vi.fn(async (_url: string | URL, _options?: RequestInit) => new Response(JSON.stringify({ results: [[1]] }), { status: 200 }))
    vi.stubGlobal('fetch', fetch)
    expect(await posthogQuery({ personalApiKey: 'cle', projectId: 42, host: 'https://ph.test' })!('select 1')).toEqual([[1]])
    const [url, options] = fetch.mock.calls[0]!
    expect(url).toBe('https://ph.test/api/projects/42/query/')
    expect(options?.method).toBe('POST')
    expect(options?.headers).toMatchObject({ 'Authorization': 'Bearer cle', 'Content-Type': 'application/json' })
    expect(options?.signal).toBeInstanceOf(AbortSignal)
  })
})
