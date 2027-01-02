import { readFile } from 'node:fs/promises'
import { runMigrations } from '../database/migrate'
import { seedDatabase } from '../database/seed'
import { type Database, useDb, useDbClient } from './db'
import { isContestEnabled } from './features'

const bundledMigrations: Record<string, string> = import.meta.glob(
  ['../database/migrations/*.sql', '../database/migrations/meta/_journal.json'],
  { query: '?raw', eager: true, import: 'default' },
)

async function readMigrationAsset(name: string): Promise<string | null> {
  const bundled = bundledMigrations[`../database/migrations/${name}`]
  if (bundled !== undefined) return bundled
  return readFile(new URL(`../database/migrations/${name}`, import.meta.url), 'utf8').catch(() => null)
}

let ready: Promise<Database> | undefined

/** Base migrée et initialisée. À attendre avant toute requête. */
export function readyDb(): Promise<Database> {
  ready ??= (async () => {
    const applied = await runMigrations(useDbClient(), readMigrationAsset)
    if (applied.length) console.info(`[db] migrations appliquées : ${applied.join(', ')}`)
    if (await seedDatabase(useDb(), { seedDefaultContest: isContestEnabled() })) {
      console.info('[db] base initialisée')
    }
    return useDb()
  })().catch((error) => {
    ready = undefined
    throw error
  })
  return ready
}
