import { describe, expect, it } from 'vitest'
import { modalWindow, pickModalMessage } from '../../shared/domain/modal'

const base = { enabled: true, priority: 0, startsAt: null, endsAt: null, updatedAt: '2026-01-01T00:00:00Z' }

describe('message de modale', () => {
  const messages = [
    { ...base, id: 'menu', kind: 'menu' as const, priority: 10 },
    { ...base, id: 'event', kind: 'event' as const, priority: 100, startsAt: '2026-09-25T22:00:00Z', endsAt: '2026-09-26T22:00:00Z' },
    { ...base, id: 'off', kind: 'info' as const, priority: 1000, enabled: false },
  ]

  it('choisit le message actif le plus prioritaire', () => {
    expect(pickModalMessage(messages, '2026-09-26T12:00:00Z')?.id).toBe('event')
  })

  it('revient au message permanent après la fenêtre', () => {
    expect(pickModalMessage(messages, '2026-09-27T12:00:00Z')?.id).toBe('menu')
  })

  it('ignore les messages désactivés', () => {
    expect(pickModalMessage(messages.slice(2), '2026-09-27T12:00:00Z')).toBeNull()
  })

  it.each([
    ['avec décalage', '2026-12-24T18:30:00+01:00', '2026-12-24T22:00:00+01:00'],
    ['en UTC sans millisecondes', '2026-12-24T17:30:00Z', '2026-12-24T21:00:00Z'],
  ])('compare des instants, pas du texte : fenêtre %s', (_, startsAt, endsAt) => {
    const message = { ...base, id: 'noel', kind: 'event' as const, startsAt, endsAt }
    const at = (now: string) => [modalWindow(message, now), pickModalMessage([message], now)?.id]
    expect(at('2026-12-24T17:29:59.999Z')).toEqual(['scheduled', undefined])
    expect(at('2026-12-24T17:30:00.000Z')).toEqual(['active', 'noel'])
    expect(at('2026-12-24T17:45:00.000Z')).toEqual(['active', 'noel'])
    expect(at('2026-12-24T20:59:59.999Z')).toEqual(['active', 'noel'])
    expect(at('2026-12-24T21:00:00.000Z')).toEqual(['expired', undefined])
  })

  it('n\'affiche jamais un message dont une date est illisible', () => {
    const message = { ...base, id: 'casse', kind: 'info' as const }
    expect(pickModalMessage([{ ...message, startsAt: 'demain' }], '2026-12-24T17:30:00Z')).toBeNull()
    expect(pickModalMessage([{ ...message, endsAt: 'demain' }], '2026-12-24T17:30:00Z')).toBeNull()
  })
})
