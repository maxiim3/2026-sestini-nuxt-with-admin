import { afterEach, describe, expect, it, vi } from 'vitest'
import { createGoogleReviews, googlePlacesReader } from '../../server/services/reviews'

const DAY = 86_400_000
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

  it('ne garde pas une erreur réseau', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { read, load, names } = setup()
    read.mockRejectedValueOnce(new Error('panne simulée'))
    expect(await load()).toEqual(UNAVAILABLE)
    expect(await names()).toEqual(['A'])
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
    vi.stubGlobal('$fetch', fetch)
    for (const config of [{ apiKey: '', placeId: 'fiche' }, { apiKey: 'cle', placeId: '' }]) {
      expect(await createGoogleReviews(googlePlacesReader(config))()).toEqual(UNAVAILABLE)
    }
    expect(fetch).not.toHaveBeenCalled()
  })

  it('extrait les avis de la réponse, avec une attente limitée', async () => {
    const fetch = vi.fn(async (_url: string, _options: object) => ({ result: { reviews: [review('A')] } }))
    vi.stubGlobal('$fetch', fetch)
    const { reviews, source } = await createGoogleReviews(googlePlacesReader({ apiKey: 'cle', placeId: 'fiche' }))()
    expect(source).toBe('google')
    expect(reviews).toEqual([review('A')])
    expect(fetch.mock.calls[0]![1]).toMatchObject({ query: { place_id: 'fiche', key: 'cle' }, timeout: 4000, retry: 0 })
  })
})
