import { readFile } from 'node:fs/promises'
import { createClient } from '@libsql/client'
import { drizzle } from 'drizzle-orm/libsql'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { runMigrations } from '../../server/database/migrate'
import * as schema from '../../server/database/schema'
import { seedDatabase } from '../../server/database/seed'
import { loadPublicSnapshot } from '../../server/services/catalog'
import { type Actor, commitOperations, previewOperations, proposeChangeset, publishChangeset, undoChangeset } from '../../server/services/operations'
import { sendLlmsTxt } from '../../server/utils/llms'
import { isPublicPage, publicCacheHeaders, setNoStore, setPublicCache } from '../../server/utils/public-cache'

function directives(now: string) {
  const value = publicCacheHeaders(new Date(now))['Vercel-CDN-Cache-Control']
  return Object.fromEntries(value.split(', ').map((part) => {
    const [name, seconds] = part.split('=')
    return [name, seconds === undefined ? true : Number(seconds)]
  }))
}

describe('durée de vie des pages publiques', () => {
  it('en journée : 60 s fraîche, jamais plus d’une heure en tout', () => {
    const d = directives('2026-12-27T12:00:00+01:00')
    expect(d['max-age']).toBe(60)
    expect(Number(d['max-age']) + Number(d['stale-while-revalidate'])).toBe(3600)
  })

  it('le navigateur revérifie toujours', () => {
    expect(publicCacheHeaders()['Cache-Control']).toBe('public, max-age=0, must-revalidate')
  })

  it.each([
    ['hiver', '2026-12-27T23:30:00+01:00', '2026-12-28T00:00:00+01:00'],
    ['été', '2026-07-14T23:30:00+02:00', '2026-07-15T00:00:00+02:00'],
    ['passage à l’heure d’été', '2026-03-29T01:30:00+01:00', '2026-03-30T00:00:00+02:00'],
    ['passage à l’heure d’hiver', '2026-10-25T01:30:00+02:00', '2026-10-26T00:00:00+01:00'],
    ['dernière minute', '2026-12-27T23:59:30+01:00', '2026-12-28T00:00:00+01:00'],
  ])('ne passe jamais minuit à Paris (%s)', (_name, now, midnight) => {
    const d = directives(now)
    const left = (Date.parse(midnight) - Date.parse(now)) / 1000
    expect(Number(d['max-age']) + Number(d['stale-while-revalidate'])).toBeLessThan(left)
    // En cas de panne, la dernière page reste servie jusqu'à la fin de la journée
    expect(Number(d['max-age']) + Number(d['stale-if-error'])).toBe(left - 10)
  })

  it('juste avant minuit : rien n’est gardé', () => {
    expect(directives('2026-12-27T23:59:52+01:00')).toEqual({ 'no-store': true })
  })
})

describe('pages concernées', () => {
  it.each(['/', '/la-carte', '/la-carte/', '/pignan', '/pignan?utm_source=x', '/en', '/en/menu', '/it/dove-siamo'])('garde %s', (path) => {
    expect(isPublicPage(path)).toBe(true)
  })
  it.each(['/atelier', '/atelier/carte', '/api/public/site', '/print/carte', '/gain/ABC', '/en/gain/ABC', '/inconnue', '/english'])('ne garde pas %s', (path) => {
    expect(isPublicPage(path)).toBe(false)
  })
})

describe('/en/llms.txt', () => {
  const event = {} as Parameters<typeof sendLlmsTxt>[0]
  let headers: Record<string, string>

  beforeEach(async () => {
    headers = {}
    const client = createClient({ url: ':memory:' })
    await runMigrations(client, name => readFile(new URL(`../../server/database/migrations/${name}`, import.meta.url), 'utf8'))
    const db = drizzle(client, { schema })
    await seedDatabase(db)
    const globals = {
      getRequestHeader: () => undefined,
      setResponseHeader: (_event: unknown, name: string, value: string) => { headers[name] = value },
      setResponseHeaders: (_event: unknown, values: Record<string, string>) => Object.assign(headers, values),
      getSiteConfig: () => ({ indexable: true, url: 'https://exemple.test' }),
      readPublicSnapshot: () => loadPublicSnapshot(db),
      setNoStore,
      setPublicCache,
    }
    for (const [name, value] of Object.entries(globals)) vi.stubGlobal(name, value)
    // Le middleware des pages publiques passe avant : l’adresse a la forme d’une page traduite
    expect(isPublicPage('/en/llms.txt')).toBe(true)
    setPublicCache(event)
  })
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('site ouvert : gardé en cache et vidé comme les pages', async () => {
    vi.stubEnv('MICH_SITE_LIVE', 'true')
    expect(await sendLlmsTxt(event, 'en')).toContain('Wood-fired pizza truck')
    expect(headers).toMatchObject({ 'Cache-Control': 'public, max-age=0, must-revalidate', 'Vercel-Cache-Tag': 'site-public' })
  })

  it('site fermé : jamais gardé, pour apparaître dès l’ouverture', async () => {
    vi.stubEnv('MICH_SITE_LIVE', 'false')
    await sendLlmsTxt(event, 'en')
    expect(headers).toMatchObject({ 'Cache-Control': 'no-store', 'Vercel-CDN-Cache-Control': 'no-store' })
  })
})

describe('publication', () => {
  const actor: Actor = { type: 'user', id: null, label: 'test' }
  const operations = [{ op: 'update', entity: 'pizza', id: 'la-margherita', data: { priceCents: 1200 } }]
  const CONTEXT = Symbol.for('@vercel/request-context')
  const purge = vi.fn()
  let db: ReturnType<typeof drizzle<typeof schema>>

  beforeEach(async () => {
    const client = createClient({ url: ':memory:' })
    await runMigrations(client, name => readFile(new URL(`../../server/database/migrations/${name}`, import.meta.url), 'utf8'))
    db = drizzle(client, { schema })
    await seedDatabase(db)
    purge.mockReset().mockResolvedValue(undefined)
    vi.stubGlobal(CONTEXT as unknown as string, { get: () => ({ purge: { dangerouslyDeleteByTag: purge }, waitUntil: () => {} }) })
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('une publication directe, un brouillon publié et une annulation vident le cache', async () => {
    const tag = publicCacheHeaders()['Vercel-Cache-Tag']
    const { changesetId } = await commitOperations(db, 'Prix', operations, actor)
    expect(purge).toHaveBeenCalledTimes(1)
    expect(purge.mock.calls[0]![0]).toBe(tag)
    await undoChangeset(db, changesetId, actor)
    expect(purge).toHaveBeenCalledTimes(2)
    const draft = await proposeChangeset(db, 'Prix', operations, actor)
    await publishChangeset(db, draft.id, actor)
    expect(purge).toHaveBeenCalledTimes(3)
  })

  it('un aperçu, un brouillon ou une publication refusée n’y touchent pas', async () => {
    await previewOperations(db, operations, actor)
    await proposeChangeset(db, 'Prix', operations, actor)
    await expect(commitOperations(db, 'Refusé', [{ op: 'update', entity: 'pizza', id: 'inconnue', data: { priceCents: 1 } }], actor)).rejects.toThrow()
    expect(purge).not.toHaveBeenCalled()
  })

  it('n’attend pas Vercel', async () => {
    purge.mockReturnValue(new Promise(() => {}))
    await expect(commitOperations(db, 'Prix', operations, actor)).resolves.toBeTruthy()
  })

  it.each([
    ['refuse', () => Promise.reject(new Error('429'))],
    ['plante', () => { throw new Error('indisponible') }],
  ])('publie quand même si Vercel %s, réessaie une seule fois puis journalise', async (_name, fail) => {
    vi.useFakeTimers({ toFake: ['setTimeout'] })
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    purge.mockImplementation(fail)
    await expect(commitOperations(db, 'Prix', operations, actor)).resolves.toBeTruthy()
    expect(purge).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(10_000)
    expect(purge).toHaveBeenCalledTimes(2)
    expect(log).toHaveBeenCalledOnce()
    await vi.advanceTimersByTimeAsync(60_000)
    expect(purge).toHaveBeenCalledTimes(2)
  })

  it('un second essai réussi ne laisse pas d’erreur', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout'] })
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    purge.mockRejectedValueOnce(new Error('429'))
    await commitOperations(db, 'Prix', operations, actor)
    await vi.advanceTimersByTimeAsync(10_000)
    expect(purge).toHaveBeenCalledTimes(2)
    expect(log).not.toHaveBeenCalled()
  })

  it('ne fait rien hors de Vercel', async () => {
    vi.unstubAllGlobals()
    await expect(commitOperations(db, 'Prix', operations, actor)).resolves.toBeTruthy()
  })
})
