import { createHash, timingSafeEqual } from 'node:crypto'
import type { Actor } from '../services/operations'
import { type AppEnv, readEnv } from './env'
import { jsonResponse } from './http'

export const MCP_BEARER_REALM = 'mich-pizza-mcp'

export interface McpAuth {
  label: 'owner'
  role: 'owner'
}

export type BearerCheckResult
  = | { ok: true }
    | { ok: false, status: 401 | 503, message: string }

function sha256Digest(value: string): Buffer {
  return createHash('sha256').update(value, 'utf8').digest()
}

/** Vérifie `Authorization: Bearer <token>` en temps constant via condensats SHA-256 (32 octets). */
export function verifyBearerToken(header: string | null | undefined, expectedToken: string): BearerCheckResult {
  const configured = expectedToken.trim()
  if (!configured) {
    return {
      ok: false,
      status: 503,
      message: 'Serveur MCP non configuré : définissez la variable d\'environnement MICH_MCP_TOKEN.',
    }
  }

  const match = /^Bearer\s+(\S+)$/i.exec((header ?? '').trim())
  const provided = match?.[1]
  if (!provided) {
    return {
      ok: false,
      status: 401,
      message: 'Jeton MCP manquant ou mal formé (en-tête Authorization: Bearer <jeton> requis).',
    }
  }

  const valid = timingSafeEqual(sha256Digest(configured), sha256Digest(provided))
  if (!valid) {
    return {
      ok: false,
      status: 401,
      message: 'Jeton MCP invalide.',
    }
  }

  return { ok: true }
}

/** Authentifie une requête HTTP Web Standard sur `/mcp` ou `/api/agent/media`. */
export function authenticateMcpRequest(
  request: Request,
  env: AppEnv = readEnv(),
): { auth: McpAuth } | { response: Response } {
  const check = verifyBearerToken(request.headers.get('authorization'), env.mcpToken)
  if (!check.ok) {
    const headers: Record<string, string> = { 'Cache-Control': 'no-store' }
    if (check.status === 401) {
      headers['WWW-Authenticate'] = `Bearer realm="${MCP_BEARER_REALM}"`
    }
    return {
      response: jsonResponse({ error: check.message }, { status: check.status, headers }),
    }
  }
  return { auth: { label: 'owner', role: 'owner' } }
}

export function mcpActor(auth: McpAuth): Actor {
  return { type: 'mcp', id: null, label: auth.label, role: auth.role }
}
