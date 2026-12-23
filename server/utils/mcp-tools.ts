import { z } from 'zod'
import type { TokenScope } from '../database/schema'
import * as s from '../database/schema'
import { commitOperations, HumanApprovalError, type OperationSource, proposeChangeset } from '../services/operations'
import { toText } from '../services/changes'
import type { McpAuth } from './mcp-auth'

interface ToolContext {
  auth: McpAuth
  db: Database
}

type ToolResult = { content: { type: 'text', text: string }[], isError?: boolean }

/**
 * Schéma d'entrée strict : un champ mal nommé est refusé au lieu d'être ignoré.
 * Le SDK accepte un objet Zod, le toolkit ne type que la forme brute : d'où la conversion.
 */
export function strictInput<const T extends z.ZodRawShape>(shape: T): T {
  return z.strictObject(shape) as unknown as T
}

/**
 * Exécute un outil MCP : vérifie la portée du jeton, journalise l'appel
 * (audit_log) et transforme le résultat ou l'erreur en réponse MCP.
 */
export async function mcpCall(tool: string, input: unknown, scope: TokenScope, fn: (ctx: ToolContext) => Promise<unknown>): Promise<ToolResult> {
  const auth = useMcpAuth()
  const db = await readyDb()
  try {
    requireScope(auth, scope)
    const result = await fn({ auth, db })
    await db.insert(s.auditLog).values({ tokenId: auth.tokenId, userId: auth.userId, tool, input: input as object, ok: true })
    return { content: [{ type: 'text', text: typeof result === 'string' ? result : JSON.stringify(result, null, 2) }] }
  }
  catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    await db.insert(s.auditLog).values({ tokenId: auth.tokenId, userId: auth.userId, tool, input: input as object, ok: false, error: message })
    return { content: [{ type: 'text', text: `Erreur : ${message}` }], isError: true }
  }
}

/**
 * Écriture depuis l'IA : brouillon par défaut (à valider dans l'atelier).
 * Publication directe si demandée, autorisée par le jeton et sans effet sensible ;
 * un changement sensible devient un brouillon qu'un humain doit publier.
 */
export async function mcpWrite(ctx: ToolContext, title: string, operations: OperationSource, publish = false) {
  const actor = mcpActor(ctx.auth)
  if (publish) {
    requireScope(ctx.auth, 'publish')
    try {
      const { changesetId, created, changes } = await commitOperations(ctx.db, title, operations, actor)
      return { status: 'published', message: `Publié : ${title}. Visible sur le site d'ici une minute (cache).`, changesetId, created, changes: toText(changes ?? []) }
    }
    catch (error) {
      if (!(error instanceof HumanApprovalError)) throw error
    }
  }
  const { id, changes, needsHuman } = await proposeChangeset(ctx.db, title, operations, actor)
  const reviewUrl = `${getRequestURL(useEvent()).origin}/atelier/brouillons`
  const next = needsHuman.length
    ? `Rien n'est en ligne : ce changement ${needsHuman.join(' ; ')}. Un humain doit le publier dans l'atelier (${reviewUrl}).`
    : `Il doit être validé dans l'atelier (${reviewUrl}), ou publié avec decide_draft si votre jeton a la portée « publish ».`
  return { status: 'draft', message: `Brouillon créé : ${title}. ${next}`, changesetId: id, needsHuman, changes: toText(changes), reviewUrl }
}

export const publishFlag = {
  describe: 'true = publier immédiatement (jeton avec portée « publish » requis ; un changement sensible reste un brouillon à valider par un humain). Par défaut : brouillon à valider par un humain dans l\'atelier.',
}
