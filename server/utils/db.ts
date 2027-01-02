import { existsSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { createClient as createNodeClient, type Client } from '@libsql/client'
import { createClient as createWebClient } from '@libsql/client/web'
import { drizzle, type LibSQLDatabase } from 'drizzle-orm/libsql'
import * as schema from '../database/schema'
import { readEnv } from './env'

export { schema }
export type Database = LibSQLDatabase<typeof schema>

const DEFAULT_LOCAL_DB_PATH = '.data/mich.db'
const LEGACY_LOCAL_DB_PATH = '.data/sestini.db'
const DEFAULT_VERCEL_DB_URL = 'file:/tmp/mich.db'
const REMOTE_URL_RE = /^(?:libsql|https?|wss?):\/\//i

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

export function isRemoteDatabaseUrl(url: string): boolean {
  return REMOTE_URL_RE.test(url)
}

/**
 * URL de la base : Turso en production (DB_URL/NUXT_DB_URL + DB_AUTH_TOKEN/NUXT_DB_AUTH_TOKEN),
 * fichier local en développement. Sans configuration sur Vercel, on tombe sur
 * une base de démonstration dans /tmp, recréée à chaque démarrage à froid.
 */
export function databaseUrl(): string {
  const env = readEnv()
  return resolveDefaultDatabaseUrl({
    dbUrl: env.db.url || undefined,
    vercel: env.vercel ? '1' : undefined,
  })
}

export function isDemoDatabase(): boolean {
  return databaseUrl().startsWith('file:/tmp')
}

export function ensureLocalDatabaseDir(url: string): void {
  if (!url.startsWith('file:')) return
  const filePath = url.slice('file:'.length)
  if (!filePath || filePath === ':memory:') return
  mkdirSync(dirname(filePath), { recursive: true })
}

export function useDb(): Database {
  if (!db) {
    const env = readEnv()
    const url = databaseUrl()
    ensureLocalDatabaseDir(url)
    const createClient = isRemoteDatabaseUrl(url) ? createWebClient : createNodeClient
    client = createClient({ url, authToken: env.db.authToken || undefined })
    db = drizzle(client, { schema })
  }
  return db
}

export function useDbClient(): Client {
  useDb()
  return client!
}
