import { existsSync } from 'node:fs'
import { createClient, type Client } from '@libsql/client'
import { drizzle, type LibSQLDatabase } from 'drizzle-orm/libsql'
import * as schema from '../database/schema'

export { schema }
export type Database = LibSQLDatabase<typeof schema>

const DEFAULT_LOCAL_DB_PATH = '.data/mich.db'
const LEGACY_LOCAL_DB_PATH = '.data/sestini.db'
const DEFAULT_VERCEL_DB_URL = 'file:/tmp/mich.db'

let client: Client | undefined
let db: Database | undefined

/**
 * Résout l'URL de la base sans dépendre du runtime Nuxt.
 * En local, conserve un éventuel `.data/sestini.db` si `.data/mich.db` n'existe pas encore.
 */
export function resolveDefaultDatabaseUrl(
  env: { dbUrl?: string, vercel?: string },
  exists: (path: string) => boolean = existsSync,
): string {
  if (env.dbUrl) return env.dbUrl
  if (env.vercel) return DEFAULT_VERCEL_DB_URL
  if (!exists(DEFAULT_LOCAL_DB_PATH) && exists(LEGACY_LOCAL_DB_PATH)) {
    return `file:${LEGACY_LOCAL_DB_PATH}`
  }
  return `file:${DEFAULT_LOCAL_DB_PATH}`
}

/**
 * URL de la base : Turso en production (NUXT_DB_URL + NUXT_DB_AUTH_TOKEN),
 * fichier local en développement. Sans configuration sur Vercel, on tombe sur
 * une base de démonstration dans /tmp, recréée à chaque démarrage à froid.
 */
export function databaseUrl(): string {
  const config = useRuntimeConfig()
  return resolveDefaultDatabaseUrl({ dbUrl: config.db.url, vercel: process.env.VERCEL })
}

export function isDemoDatabase(): boolean {
  return databaseUrl().startsWith('file:/tmp')
}

export function useDb(): Database {
  if (!db) {
    const config = useRuntimeConfig()
    client = createClient({ url: databaseUrl(), authToken: config.db.authToken || undefined })
    db = drizzle(client, { schema })
  }
  return db
}

export function useDbClient(): Client {
  useDb()
  return client!
}
