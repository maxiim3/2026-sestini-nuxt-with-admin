import { createClient, type Client } from '@libsql/client'
import { drizzle, type LibSQLDatabase } from 'drizzle-orm/libsql'
import * as schema from '../database/schema'

export { schema }
export type Database = LibSQLDatabase<typeof schema>

/** Au-delà, une page publique répond 503 plutôt que d'attendre la base */
export const PUBLIC_READ_TIMEOUT_MS = 5000

let client: Client | undefined
let db: Database | undefined
let publicClient: Client | undefined
let publicDb: Database | undefined

/**
 * URL de la base : Turso en production (NUXT_DB_URL + NUXT_DB_AUTH_TOKEN),
 * fichier local en développement. Sans configuration sur Vercel, on tombe sur
 * une base de démonstration dans /tmp, recréée à chaque démarrage à froid.
 */
export function databaseUrl(): string {
  const config = useRuntimeConfig()
  if (config.db.url) return config.db.url
  return process.env.VERCEL ? 'file:/tmp/sestini.db' : 'file:.data/sestini.db'
}

export function isDemoDatabase(): boolean {
  return databaseUrl().startsWith('file:/tmp')
}

/** Avec `timeoutMs`, une requête distante plus longue est abandonnée. Sans effet sur un fichier local. */
export function openClient(url: string, authToken?: string, timeoutMs?: number): Client {
  return createClient({
    url,
    authToken,
    ...(timeoutMs && { fetch: (request: Request) => fetch(request, { signal: AbortSignal.timeout(timeoutMs) }) }),
  })
}

export function useDb(): Database {
  if (!db) {
    const config = useRuntimeConfig()
    client = openClient(databaseUrl(), config.db.authToken || undefined)
    db = drizzle(client, { schema })
  }
  return db
}

export function useDbClient(): Client {
  useDb()
  return client!
}

/** Client à part pour les lectures publiques : leur délai ne coupe jamais une écriture de l'atelier ou du MCP */
export function usePublicDbClient(): Client {
  if (databaseUrl().startsWith('file:')) return useDbClient()
  return publicClient ??= openClient(databaseUrl(), useRuntimeConfig().db.authToken || undefined, PUBLIC_READ_TIMEOUT_MS)
}

export function usePublicDb(): Database {
  return publicDb ??= drizzle(usePublicDbClient(), { schema })
}
