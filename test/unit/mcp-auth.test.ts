import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as schema from '../../server/database/schema'
import { authenticateMcp, createApiToken } from '../../server/utils/mcp-auth'
import { randomToken, sha256 } from '../../server/utils/crypto'
import { freshDb, type TestDb } from './helpers/mcp'

let db: TestDb
let userId: string
beforeEach(async () => {
  db = await freshDb()
  userId = (await db.select().from(schema.users))[0]!.id
  vi.stubGlobal('readyDb', async () => db)
  vi.stubGlobal('randomToken', randomToken)
  vi.stubGlobal('sha256', sha256)
  vi.stubGlobal('getHeader', (event: { token: string }) => `Bearer ${event.token}`)
})
const login = (token: string) => authenticateMcp({ token } as never)

describe('jetons MCP', () => {
  it('les nouveaux jetons commencent par mich_', async () => {
    const { token, row } = await createApiToken(userId, 'Neuf', ['read'], 30)
    expect(token).toMatch(/^mich_/)
    expect(row.prefix).toBe(token.slice(0, 11))
    expect(await login(token)).toMatchObject({ scopes: ['read'] })
  })

  it('un jeton porte le rôle de sa personne', async () => {
    const { token } = await createApiToken(userId, 'Rôle', ['read'], 30)
    expect(await login(token)).toMatchObject({ role: 'owner' })
    await db.update(schema.users).set({ role: 'editor' })
    expect(await login(token)).toMatchObject({ role: 'editor' })
  })

  it('les jetons sestini_ existants restent valables', async () => {
    const token = `sestini_${randomToken()}`
    await db.insert(schema.apiTokens).values({ userId, name: 'Ancien', prefix: 'sestini_abc', tokenHash: await sha256(token), scopes: ['read'] })
    expect(await login(token)).toMatchObject({ scopes: ['read'] })
  })

  it('un jeton inconnu, révoqué ou expiré est refusé', async () => {
    expect(await login('mich_inconnu')).toBeNull()
    const { token } = await createApiToken(userId, 'X', ['read'], 30)
    await db.update(schema.apiTokens).set({ expiresAt: '2020-01-01T00:00:00.000Z' })
    expect(await login(token)).toBeNull()
    await db.update(schema.apiTokens).set({ expiresAt: null, revokedAt: '2020-01-01T00:00:00.000Z' })
    expect(await login(token)).toBeNull()
  })
})
