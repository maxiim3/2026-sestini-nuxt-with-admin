import { eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as schema from '../../server/database/schema'
import { removeUser } from '../../server/services/users'
import { requireAdmin } from '../../server/utils/admin'
import { randomToken, sha256 } from '../../server/utils/crypto'
import { authenticateMcp, createApiToken } from '../../server/utils/mcp-auth'
import { freshDb, type TestDb } from './helpers/mcp'

let db: TestDb
let owner: typeof schema.users.$inferSelect
let editor: typeof schema.users.$inferSelect
const clear = vi.fn()

beforeEach(async () => {
  db = await freshDb()
  owner = (await db.select().from(schema.users))[0]!
  editor = (await db.insert(schema.users).values({ email: 'jeremy@exemple.test', name: 'Jérémy', role: 'editor' }).returning())[0]!
  clear.mockReset()
  vi.stubGlobal('readyDb', async () => db)
  vi.stubGlobal('randomToken', randomToken)
  vi.stubGlobal('sha256', sha256)
  vi.stubGlobal('getHeader', (event: { token: string }) => `Bearer ${event.token}`)
  vi.stubGlobal('requireUserSession', async (event: { user: unknown }) => ({ user: event.user }))
  vi.stubGlobal('clearUserSession', clear)
  vi.stubGlobal('createError', (e: { statusMessage: string }) => Object.assign(new Error(e.statusMessage), e))
})
const session = (user: unknown) => requireAdmin({ user } as never)

describe('retrait d’un utilisateur', () => {
  it('coupe sa session, ses jetons et ses liens de connexion', async () => {
    const { token } = await createApiToken(editor.id, 'Jeton', ['read'], 30)
    await db.insert(schema.magicLinks).values({ email: editor.email, tokenHash: 'x', expiresAt: '2099-01-01T00:00:00.000Z' })
    expect((await session(editor)).user.email).toBe(editor.email)
    expect(await authenticateMcp({ token } as never)).not.toBeNull()

    await removeUser(db, editor.id)
    await expect(session(editor)).rejects.toMatchObject({ statusCode: 401 })
    expect(clear).toHaveBeenCalled()
    expect(await authenticateMcp({ token } as never)).toBeNull()
    expect(await db.select().from(schema.apiTokens)).toHaveLength(0)
    expect(await db.select().from(schema.magicLinks)).toHaveLength(0)
  })

  it('ne rouvre pas l’ancienne session si la personne est ajoutée de nouveau', async () => {
    await removeUser(db, editor.id)
    await db.insert(schema.users).values({ email: editor.email, role: 'editor' })
    await expect(session(editor)).rejects.toMatchObject({ statusCode: 401 })
  })

  it('refuse de retirer le dernier propriétaire', async () => {
    await expect(removeUser(db, owner.id)).rejects.toThrow(/dernier propriétaire/)
    await db.update(schema.users).set({ role: 'owner' }).where(eq(schema.users.id, editor.id))
    await removeUser(db, owner.id)
    await expect(removeUser(db, editor.id)).rejects.toThrow(/dernier propriétaire/)
  })

  it('signale un utilisateur inconnu', async () => {
    await expect(removeUser(db, 'nope')).rejects.toThrow(/introuvable/)
  })
})

describe('droits', () => {
  it('le rôle vient de la base, pas du cookie', async () => {
    expect((await session({ ...editor, role: 'owner' })).user.role).toBe('editor')
  })

  it('seul le jeton d’un propriétaire peut publier', async () => {
    const mine = await createApiToken(owner.id, 'P', ['read', 'publish'], 30)
    const theirs = await createApiToken(editor.id, 'E', ['read', 'write', 'publish'], 30)
    expect((await authenticateMcp({ token: mine.token } as never))?.scopes).toContain('publish')
    expect((await authenticateMcp({ token: theirs.token } as never))?.scopes).toEqual(['read', 'write'])
  })
})
