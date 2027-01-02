import { afterEach, describe, expect, it, vi } from 'vitest'
import { subscribeSchema } from '../../server/services/subscribers'
import { assertRequestRateLimit, createRateLimit, readPublicJsonForm } from '../../server/utils/public-form'

const MINUTE = 60_000

describe('garde des formulaires publics', () => {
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
    const req = () => new Request('https://www.mich-pizza.fr/api/public/subscribe', {
      method: 'POST',
      headers: { 'x-forwarded-for': '1.2.3.4, 10.0.0.1' },
    })
    assertRequestRateLimit(req(), limit)
    expect(() => assertRequestRateLimit(req(), limit)).toThrow(expect.objectContaining({
      statusCode: 429,
      statusMessage: 'Trop de tentatives. Réessayez dans quelques minutes.',
    }))
  })

  it('lit un formulaire valide, écarte le robot et explique une erreur', async () => {
    const read = (body: unknown) => readPublicJsonForm(new Request('https://www.mich-pizza.fr/api/public/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }), subscribeSchema)
    expect(await read({ email: 'Client@exemple.fr', website: ' ' })).toMatchObject({ email: 'client@exemple.fr' })
    expect(await read({ email: 'robot@exemple.fr', website: 'https://spam.test' })).toBeNull()
    await expect(read({ email: 'non' })).rejects.toMatchObject({ statusCode: 400, statusMessage: 'Adresse e-mail invalide' })
  })
})
