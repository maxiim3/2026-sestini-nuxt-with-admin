import { afterEach, describe, expect, it, vi } from 'vitest'
import * as schema from '../../server/database/schema'
import { createGoogleReviews, googlePlacesReader } from '../../server/services/reviews'
import { freshDb } from './helpers/mcp'

const DAY = 86_400_000
const BACK_OFF = 5 * 60_000
const UNAVAILABLE = { reviews: [], source: 'unavailable' }

const review = (author_name: string, rating = 5, time = 100) =>
  ({ author_name, rating, time, text: 'Avis de test', author_url: '', relative_time_description: '', original_language: 'fr' })

/** Module d'avis avec une fiche Google simulée et une horloge réglable */
function setup(initial: unknown = [review('A')]) {
  let time = Date.parse('2026-12-01T12:00:00Z')
  const read = vi.fn(async (): Promise<unknown> => initial)
  const load = createGoogleReviews(read, () => time)
  return {
    read,
    load,
    names: async () => (await load()).reviews.map(r => r.author_name),
    advance: (ms: number) => { time += ms },
  }
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('avis Google', () => {
  it('garde les avis de 4 étoiles et plus, du plus récent au plus ancien', async () => {
    const { names } = setup([review('Trois', 3, 400), review('Quatre', 4, 200), review('Ancien', 5, 100), review('Récent', 5, 300)])
    expect(await names()).toEqual(['Récent', 'Quatre', 'Ancien'])
  })

  it('écarte les avis incomplets', async () => {
    const { names } = setup([null, { rating: 5 }, { ...review('Sans texte'), text: undefined }, review('Complet')])
    expect(await names()).toEqual(['Complet'])
  })

  it('n’interroge Google qu’une fois en 10 jours, puis relit la fiche', async () => {
    const { read, names, advance } = setup()
    await names()
    read.mockResolvedValue([review('B')])

    advance(10 * DAY - 1)
    expect(await names()).toEqual(['A'])
    expect(read).toHaveBeenCalledTimes(1)

    advance(1)
    expect(await names()).toEqual(['B'])
    expect(read).toHaveBeenCalledTimes(2)
  })

  it('attend 5 minutes après une panne avant de rappeler Google', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { read, load, names, advance } = setup()
    read.mockRejectedValueOnce(new Error('panne simulée'))
    expect(await load()).toEqual(UNAVAILABLE)

    advance(BACK_OFF - 1)
    expect(await load()).toEqual(UNAVAILABLE)
    expect(read).toHaveBeenCalledTimes(1)

    advance(1)
    expect(await names()).toEqual(['A'])
    expect(read).toHaveBeenCalledTimes(2)
  })

  it('ressert les anciens avis quand Google est en panne à la fin des 10 jours', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { read, load, names, advance } = setup()
    await load()
    read.mockRejectedValueOnce(new Error('panne simulée')).mockResolvedValue([review('B')])

    advance(10 * DAY)
    expect(await load()).toEqual({ reviews: [review('A')], source: 'google' })
    expect(await names()).toEqual(['A'])
    expect(read).toHaveBeenCalledTimes(2)

    advance(BACK_OFF)
    expect(await names()).toEqual(['B'])
  })

  it('ne ressert pas des avis que la fiche ne contient plus', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { read, load, advance } = setup()
    await load()
    read.mockResolvedValueOnce([]).mockRejectedValueOnce(new Error('panne simulée'))

    advance(10 * DAY)
    expect(await load()).toEqual(UNAVAILABLE)
    expect(await load()).toEqual(UNAVAILABLE)
    expect(read).toHaveBeenCalledTimes(3)
  })

  it('n’écrit pas la clé Google dans les journaux quand l’appel échoue', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { read, load } = setup()
    read.mockRejectedValueOnce(new Error('GET https://maps.googleapis.com/?key=cle-secrete'))
    await load()
    expect(log).toHaveBeenCalledOnce()
    expect(JSON.stringify(log.mock.calls.flat().map(String))).not.toContain('cle-secrete')
  })

  it.each([
    ['une liste vide', []],
    ['une réponse sans avis', undefined],
    ['des avis tous sous le seuil', [review('Trois', 3)]],
  ])('ne garde pas %s', async (_label, answer) => {
    const { read, load, names } = setup()
    read.mockResolvedValueOnce(answer)
    expect(await load()).toEqual(UNAVAILABLE)
    expect(await names()).toEqual(['A'])
  })
})

describe('lecture de la fiche Google Places', () => {
  it('n’appelle pas Google et n’invente aucun avis sans clé ou sans fiche', async () => {
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)
    for (const config of [{ apiKey: '', placeId: 'fiche' }, { apiKey: 'cle', placeId: '' }]) {
      expect(await createGoogleReviews(googlePlacesReader(config))()).toEqual(UNAVAILABLE)
    }
    expect(fetch).not.toHaveBeenCalled()
  })

  it('extrait les avis de la réponse, avec une attente limitée', async () => {
    const fetch = vi.fn(async (_url: string | URL, _options?: RequestInit) => new Response(JSON.stringify({ status: 'OK', result: { reviews: [review('A')] } }), { status: 200 }))
    vi.stubGlobal('fetch', fetch)
    const { reviews, source } = await createGoogleReviews(googlePlacesReader({ apiKey: 'cle', placeId: 'fiche' }))()
    expect(source).toBe('google')
    expect(reviews).toEqual([review('A')])
    const calledUrl = new URL(String(fetch.mock.calls[0]![0]))
    expect(calledUrl.origin + calledUrl.pathname).toBe('https://maps.googleapis.com/maps/api/place/details/json')
    expect(calledUrl.searchParams.get('place_id')).toBe('fiche')
    expect(calledUrl.searchParams.get('key')).toBe('cle')
    expect(fetch.mock.calls[0]![1]?.signal).toBeInstanceOf(AbortSignal)
  })

  it.each(['REQUEST_DENIED', 'OVER_QUERY_LIMIT'])('traite le refus %s comme une panne et n’écrit que son statut', async (status) => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const fetch = vi.fn(async () => new Response(JSON.stringify({ status, error_message: 'clé cle-secrete refusée', result: { reviews: [review('A')] } }), { status: 200 }))
    vi.stubGlobal('fetch', fetch)
    const load = createGoogleReviews(googlePlacesReader({ apiKey: 'cle-secrete', placeId: 'fiche' }), () => 0)
    expect(await load()).toEqual(UNAVAILABLE)
    await load()
    expect(fetch).toHaveBeenCalledOnce()
    expect(log.mock.calls).toEqual([[`[avis] Google Places refuse la demande : ${status}`]])
  })

  it('ne traite pas une fiche sans résultat comme une panne', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ status: 'ZERO_RESULTS' }), { status: 200 })))
    expect(await createGoogleReviews(googlePlacesReader({ apiKey: 'cle', placeId: 'fiche' }))()).toEqual(UNAVAILABLE)
    expect(log).not.toHaveBeenCalled()
  })
})

/** Le vrai gestionnaire de /api/public/reviews via le seam Web Standard. */
describe('réponse publique des avis', () => {
  async function callEndpoint({ enabled, answer }: { enabled?: boolean, answer: object }) {
    vi.resetModules()
    const db = await freshDb()
    if (enabled !== undefined) {
      const value = { reviews: enabled }
      await db.insert(schema.settings).values({ key: 'site.features', value })
        .onConflictDoUpdate({ target: schema.settings.key, set: { value } })
    }
    const fetch = vi.fn(async () => new Response(JSON.stringify(answer), { status: 200 }))
    vi.stubGlobal('fetch', fetch)
    vi.stubEnv('GOOGLE_PLACES_API_KEY', 'cle')
    vi.stubEnv('GOOGLE_PLACES_PLACE_ID', 'fiche')
    const { handlePublicReviews } = await import('../../server/http/public')
    const res = await handlePublicReviews({ getDb: async () => db })
    const body = await res.json()
    return { body, fetch, cacheControl: res.headers.get('Cache-Control') }
  }
  const answer = { status: 'OK', result: { reviews: [review('A')] } }

  it('n’appelle pas Google quand « Avis clients » est désactivé', async () => {
    const { body, fetch, cacheControl } = await callEndpoint({ enabled: false, answer })
    expect(fetch).not.toHaveBeenCalled()
    expect(body).toEqual(UNAVAILABLE)
    expect(cacheControl).toBe('public, s-maxage=60, stale-while-revalidate=60')
  })

  it.each([undefined, true])('donne les avis, gardés un jour, avec le réglage à %s', async (enabled) => {
    const { body, cacheControl } = await callEndpoint({ enabled, answer })
    expect(body).toEqual({ reviews: [review('A')], source: 'google' })
    expect(cacheControl).toBe('public, s-maxage=86400, stale-while-revalidate=604800')
  })

  it('ne garde une panne qu’une minute', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { cacheControl } = await callEndpoint({ answer: { status: 'REQUEST_DENIED' } })
    expect(cacheControl).toBe('public, s-maxage=60, stale-while-revalidate=60')
  })
})
