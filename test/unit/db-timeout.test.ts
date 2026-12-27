import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { openClient } from '../../server/utils/db'

describe('délai de la base', () => {
  const RESPONSE_MS = 200
  const answer = {
    baton: null,
    base_url: null,
    results: [
      { type: 'ok', response: { type: 'execute', result: { cols: [{ name: 'n' }], rows: [[{ type: 'integer', value: '1' }]], affected_row_count: 0, last_insert_rowid: null } } },
      { type: 'ok', response: { type: 'close' } },
    ],
  }

  // Base distante lente, qui respecte l'annulation comme le vrai `fetch`
  beforeEach(() => {
    vi.stubGlobal('fetch', (_request: Request, init?: RequestInit) => new Promise((resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(init.signal!.reason))
      setTimeout(() => resolve(Response.json(answer)), RESPONSE_MS)
    }))
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('coupe une lecture publique trop longue', async () => {
    await expect(openClient('http://base.test', undefined, RESPONSE_MS / 4).execute('SELECT 1 AS n')).rejects.toThrow(/timeout/i)
  })

  it('laisse finir une requête de l’atelier ou du MCP', async () => {
    expect((await openClient('http://base.test').execute('SELECT 1 AS n')).rows[0]!.n).toBe(1)
  })
})
