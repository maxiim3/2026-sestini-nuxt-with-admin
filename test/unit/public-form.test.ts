import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { subscribeSchema } from '../../server/services/subscribers'
import { assertRateLimit, createRateLimit, readPublicForm } from '../../server/utils/public-form'

const MINUTE = 60_000

describe('garde des formulaires publics', () => {
  beforeEach(() => {
    vi.stubGlobal('createError', (error: object) => Object.assign(new Error('http'), error))
    vi.stubGlobal('readBody', async (event: { body: unknown }) => event.body)
    vi.stubGlobal('getRequestIP', (event: { ip?: string }) => event.ip)
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('bloque au-delà de la limite, client par client, puis libère après dix minutes', () => {
    const limit = createRateLimit(2)
    expect([limit.allow('a', 0), limit.allow('a', 1), limit.allow('a', 2)]).toEqual([true, true, false])
    expect(limit.allow('b', 2)).toBe(true)
    expect(limit.allow('a', 10 * MINUTE)).toBe(true)
    expect(limit.allow('a', 10 * MINUTE)).toBe(false)
  })

  it('oublie les clients inactifs, même s’ils ne reviennent jamais', () => {
    const limit = createRateLimit(5)
    for (let i = 0; i < 100; i++) limit.allow(`ip-${i}`, 0)
    limit.allow('ip-0', 5 * MINUTE)
    expect(limit.size).toBe(100)
    limit.allow('nouveau', 10 * MINUTE)
    expect(limit.size).toBe(2)
  })

  it('plafonne le nombre de clients suivis en retirant le plus ancien', () => {
    const limit = createRateLimit(1, 3)
    for (const client of ['a', 'b', 'c', 'd']) expect(limit.allow(client, 0)).toBe(true)
    expect(limit.size).toBe(3)
    expect(limit.allow('d', 1)).toBe(false)
    expect(limit.allow('a', 1)).toBe(true)
  })

  it('répond 429 avec le même message sur chaque formulaire', () => {
    const limit = createRateLimit(1)
    assertRateLimit({ ip: '1.2.3.4' } as never, limit)
    expect(() => assertRateLimit({ ip: '1.2.3.4' } as never, limit)).toThrow(expect.objectContaining({
      statusCode: 429,
      statusMessage: 'Trop de tentatives. Réessayez dans quelques minutes.',
    }))
  })

  it('lit un formulaire valide, écarte le robot et explique une erreur', async () => {
    const read = (body: unknown) => readPublicForm({ body } as never, subscribeSchema)
    expect(await read({ email: 'Client@exemple.fr', website: ' ' })).toMatchObject({ email: 'client@exemple.fr' })
    expect(await read({ email: 'robot@exemple.fr', website: 'https://spam.test' })).toBeNull()
    await expect(read({ email: 'non' })).rejects.toMatchObject({ statusCode: 400, statusMessage: 'Adresse e-mail invalide' })
  })
})
