import { afterEach, describe, expect, it, vi } from 'vitest'
import * as s from '../../server/database/schema'
import { freshDb, mcpClient } from './helpers/mcp'

describe('list_modal_messages', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('donne l\'état d\'un message dont les dates portent un décalage', async () => {
    const db = await freshDb()
    await db.insert(s.modalMessages).values({
      id: 'noel', kind: 'event', title: 'Noël', body: 'Ce soir', startsAt: '2026-12-24T18:30:00+01:00', endsAt: '2026-12-24T22:00:00+01:00',
    })
    const call = await mcpClient(db)
    vi.useFakeTimers({ toFake: ['Date'] })
    const stateAt = async (now: string) => {
      vi.setSystemTime(new Date(now))
      return (await call('list-messages')).data.find((m: { id: string }) => m.id === 'noel').state
    }
    expect(await stateAt('2026-12-24T18:29:00+01:00')).toBe('programmé')
    expect(await stateAt('2026-12-24T18:45:00+01:00')).toBe('actif')
    expect(await stateAt('2026-12-24T22:00:00+01:00')).toBe('expiré')
  })
})
