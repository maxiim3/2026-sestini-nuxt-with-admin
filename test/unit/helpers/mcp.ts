import { readFile } from 'node:fs/promises'
import { createClient } from '@libsql/client'
import { drizzle } from 'drizzle-orm/libsql'
import { z } from 'zod'
import { runMigrations } from '../../../server/database/migrate'
import * as schema from '../../../server/database/schema'
import { seedDatabase } from '../../../server/database/seed'
import { executeMcpTool, type McpToolDefinition, type ToolContext } from '../../../server/utils/mcp-tools'

export async function freshDb() {
  const client = createClient({ url: ':memory:' })
  await runMigrations(client, name => readFile(new URL(`../../../server/database/migrations/${name}`, import.meta.url), 'utf8'))
  const db = drizzle(client, { schema })
  await seedDatabase(db)
  return db
}
export type TestDb = Awaited<ReturnType<typeof freshDb>>

/**
 * Appelle les vrais outils MCP directement sur leur `ToolContext` explicite.
 * L'entrée est validée par le schéma Zod de l'outil, exactement comme via le SDK.
 */
export async function mcpClient(db: TestDb) {
  const ctx: ToolContext = {
    auth: { label: 'owner', role: 'owner' },
    db,
    origin: 'https://exemple.test',
  }

  return async function call(file: string, input: Record<string, unknown> = {}) {
    const { default: tool } = await import(/* @vite-ignore */ new URL(`../../../server/mcp/tools/${file}.ts`, import.meta.url).pathname) as { default: McpToolDefinition }
    const inputSchema = tool.inputSchema instanceof z.ZodType ? tool.inputSchema : z.object(tool.inputSchema ?? {})
    const parsed = inputSchema.safeParse(input)
    if (!parsed.success) return { ok: false, text: z.prettifyError(parsed.error), data: null }
    const result = await executeMcpTool(tool, parsed.data, ctx)
    const text = result.content[0]!.text
    let data = null
    try {
      data = JSON.parse(text)
    }
    catch { /* réponse en texte simple */ }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- réponse JSON libre d'un outil
    return { ok: !result.isError, text, data: data as any }
  }
}
