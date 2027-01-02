import { describe, expect, it } from 'vitest'
import { readEnv } from '../../server/utils/env'
import { authenticateMcpRequest, mcpActor, verifyBearerToken } from '../../server/utils/mcp-auth'

const SECRET = 'test-secret-owner-token-0123456789abcdef'
const envWith = (token: string) => readEnv({ MICH_MCP_TOKEN: token })
const reqWith = (authorization?: string) => new Request('https://www.mich-pizza.fr/mcp', {
  method: 'POST',
  headers: authorization ? { Authorization: authorization } : undefined,
})

describe('authentification Bearer unique (MICH_MCP_TOKEN)', () => {
  it('accepte exactement le secret configuré et renvoie l’acteur owner', () => {
    const res = authenticateMcpRequest(reqWith(`Bearer ${SECRET}`), envWith(SECRET))
    expect('auth' in res).toBe(true)
    if (!('auth' in res)) return
    expect(res.auth).toEqual({ label: 'owner', role: 'owner' })
    expect(mcpActor(res.auth)).toEqual({ type: 'mcp', id: null, label: 'owner', role: 'owner' })
  })

  it('refuse sans en-tête, schéma invalide, mauvais jeton ou longueur différente (401 + WWW-Authenticate, zéro fuite)', async () => {
    for (const header of [undefined, '', 'Basic abc', 'Bearer ', `Bearer ${SECRET}x`, 'Bearer mich_inconnu', 'Bearer sestini_ancien']) {
      const res = authenticateMcpRequest(reqWith(header), envWith(SECRET))
      expect('response' in res, String(header)).toBe(true)
      if (!('response' in res)) continue
      expect(res.response.status).toBe(401)
      expect(res.response.headers.get('WWW-Authenticate')).toBe('Bearer realm="mich-pizza-mcp"')
      expect(res.response.headers.get('Cache-Control')).toBe('no-store')
      const body = await res.response.text()
      expect(body).not.toContain(SECRET)
    }
  })

  it('renvoie 503 sans fuite si MICH_MCP_TOKEN est absent ou vide', async () => {
    const res = authenticateMcpRequest(reqWith(`Bearer ${SECRET}`), envWith(''))
    expect('response' in res).toBe(true)
    if (!('response' in res)) return
    expect(res.response.status).toBe(503)
    expect(res.response.headers.get('Cache-Control')).toBe('no-store')
    const body = await res.response.text()
    expect(body).toContain('MICH_MCP_TOKEN')
    expect(body).not.toContain(SECRET)
  })

  it('verifyBearerToken accepte un jeton au schéma Bearer insensible à la casse', () => {
    expect(verifyBearerToken(`bearer ${SECRET}`, SECRET)).toEqual({ ok: true })
  })
})
