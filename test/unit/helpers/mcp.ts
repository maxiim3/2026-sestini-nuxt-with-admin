import { readFile } from 'node:fs/promises'
import { createClient } from '@libsql/client'
import { drizzle } from 'drizzle-orm/libsql'
import { vi } from 'vitest'
import { z } from 'zod'
import { runMigrations } from '../../../server/database/migrate'
import * as schema from '../../../server/database/schema'
import { seedDatabase } from '../../../server/database/seed'

export async function freshDb() {
  const client = createClient({ url: ':memory:' })
  await runMigrations(client, name => readFile(new URL(`../../../server/database/migrations/${name}`, import.meta.url), 'utf8'))
  const db = drizzle(client, { schema })
  await seedDatabase(db)
  return db
}
export type TestDb = Awaited<ReturnType<typeof freshDb>>

interface Tool {
  inputSchema?: Record<string, z.ZodType> | z.ZodObject
  handler: (input: unknown) => Promise<{ content: { text: string }[], isError?: boolean }>
}

/**
 * Appelle les vrais outils MCP hors de Nitro : seuls les auto-imports liés à la
 * requête (jeton, base, URL) sont simulés. L'entrée est validée comme par le SDK.
 */
export async function mcpClient(db: TestDb, scopes: schema.TokenScope[] = ['read', 'write', 'publish']) {
  const auth = { tokenId: 'jeton-test', userId: 'user-test', label: 'IA (test)', role: 'owner', scopes }
  vi.stubGlobal('defineMcpTool', (tool: Tool) => tool)
  vi.stubGlobal('readyDb', async () => db)
  vi.stubGlobal('isDemoDatabase', () => false)
  vi.stubGlobal('useEvent', () => ({}))
  vi.stubGlobal('getRequestURL', () => new URL('https://exemple.test/mcp'))
  vi.stubGlobal('useMcpAuth', () => auth)
  const { mcpActor, requireScope } = await import('../../../server/utils/mcp-auth')
  vi.stubGlobal('mcpActor', mcpActor)
  vi.stubGlobal('requireScope', requireScope)
  for (const [name, value] of Object.entries(await import('../../../server/utils/mcp-tools'))) vi.stubGlobal(name, value)

  return async function call(file: string, input: Record<string, unknown> = {}) {
    const { default: tool } = await import(/* @vite-ignore */ new URL(`../../../server/mcp/tools/${file}.ts`, import.meta.url).pathname) as { default: Tool }
    const inputSchema = tool.inputSchema instanceof z.ZodType ? tool.inputSchema : z.object(tool.inputSchema ?? {})
    const parsed = inputSchema.safeParse(input)
    if (!parsed.success) return { ok: false, text: z.prettifyError(parsed.error), data: null }
    const result = await tool.handler(parsed.data)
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
