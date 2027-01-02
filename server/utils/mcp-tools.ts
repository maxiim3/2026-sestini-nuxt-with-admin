import { z } from 'zod'
import * as s from '../database/schema'
import { toText } from '../services/changes'
import { commitOperations, ConfirmationRequiredError, type OperationSource, proposeChangeset } from '../services/operations'
import type { Database } from './db'
import { type McpAuth, mcpActor } from './mcp-auth'

export interface ToolContext {
  auth: McpAuth
  db: Database
  origin: string
}

export type ToolResult = { content: { type: 'text', text: string }[], isError?: boolean }

export interface McpToolDefinition<TInput = unknown> {
  name: string
  description: string
  inputSchema?: z.ZodType<TInput> | z.ZodRawShape
  annotations?: { readOnlyHint?: boolean }
  handler: (input: TInput, ctx: ToolContext) => Promise<unknown>
}

export function defineTool<TShape extends z.ZodRawShape>(tool: {
  name: string
  description: string
  inputSchema: z.ZodObject<TShape>
  annotations?: { readOnlyHint?: boolean }
  handler: (input: z.infer<z.ZodObject<TShape>>, ctx: ToolContext) => Promise<unknown>
}): McpToolDefinition {
  return tool as unknown as McpToolDefinition
}

export function defineNoArgTool(tool: {
  name: string
  description: string
  annotations?: { readOnlyHint?: boolean }
  handler: (ctx: ToolContext) => Promise<unknown>
}): McpToolDefinition {
  return {
    name: tool.name,
    description: tool.description,
    inputSchema: {},
    annotations: tool.annotations,
    handler: (_input, ctx) => tool.handler(ctx),
  }
}

/** Schéma d'entrée strict : un champ mal nommé est refusé au lieu d'être ignoré. */
export function strictInput<const T extends z.ZodRawShape>(shape: T) {
  return z.strictObject(shape)
}

/**
 * Exécute un outil MCP avec son contexte explicite, journalise l'appel (`audit_log`)
 * et convertit le résultat ou l'erreur en réponse MCP.
 */
export async function executeMcpTool<TInput>(
  tool: McpToolDefinition<TInput>,
  input: TInput,
  ctx: ToolContext,
): Promise<ToolResult> {
  try {
    const result = await tool.handler(input, ctx)
    await ctx.db.insert(s.auditLog).values({ tokenId: null, userId: null, tool: tool.name, input: input as object, ok: true })
    return { content: [{ type: 'text', text: typeof result === 'string' ? result : JSON.stringify(result, null, 2) }] }
  }
  catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    await ctx.db.insert(s.auditLog).values({ tokenId: null, userId: null, tool: tool.name, input: input as object, ok: false, error: message })
    return { content: [{ type: 'text', text: `Erreur : ${message}` }], isError: true }
  }
}

/**
 * Écriture depuis l'IA : brouillon par défaut.
 * Publication directe si demandée et sans effet sensible ; un changement sensible
 * reste toujours un brouillon jusqu'à confirmation explicite via `decide_draft`.
 */
export async function mcpWrite(ctx: ToolContext, title: string, operations: OperationSource, publish = false) {
  const actor = mcpActor(ctx.auth)
  if (publish) {
    try {
      const { changesetId, created, changes } = await commitOperations(ctx.db, title, operations, actor)
      return { status: 'published', message: `Publié : ${title}. Visible sur le site d'ici une minute (cache).`, changesetId, created, changes: toText(changes ?? []) }
    }
    catch (error) {
      if (!(error instanceof ConfirmationRequiredError)) throw error
    }
  }
  const { id, changes, needsConfirmation } = await proposeChangeset(ctx.db, title, operations, actor)
  const next = needsConfirmation.length
    ? `Rien n'est en ligne : ce changement ${needsConfirmation.join(' ; ')}. Relisez-le avec preview_operations({ changesetId: "${id}" }) puis publiez-le avec decide_draft({ changesetId: "${id}", action: "publish", confirmSensitive: true }).`
    : `Relisez-le avec preview_operations({ changesetId: "${id}" }) puis publiez-le avec decide_draft({ changesetId: "${id}", action: "publish" }).`
  return { status: 'draft', message: `Brouillon créé : ${title}. ${next}`, changesetId: id, needsConfirmation, changes: toText(changes) }
}

export const publishFlag = {
  describe: 'true = publier immédiatement si le changement est courant (un changement sensible reste un brouillon à confirmer via decide_draft avec confirmSensitive: true). Par défaut : brouillon.',
}
