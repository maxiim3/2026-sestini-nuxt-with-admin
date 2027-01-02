import { readFile } from 'node:fs/promises'
import { createClient } from '@libsql/client'
import { describe, expect, it } from 'vitest'
import { runMigrations } from '../../server/database/migrate'

async function readLocalMigration(name: string) {
  return readFile(new URL(`../../server/database/migrations/${name}`, import.meta.url), 'utf8')
}

async function listTables(client: ReturnType<typeof createClient>) {
  const res = await client.execute(`SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name`)
  return res.rows.map(row => String(row.name))
}

describe('migration 0004 : suppression des tables d’authentification', () => {
  it('supprime users, magic_links et api_tokens tout en conservant le contenu et l’historique (FK ON)', async () => {
    const client = createClient({ url: ':memory:' })
    await client.execute('PRAGMA foreign_keys = ON')

    // Applique 0000..0003 comme une base de production existante
    const journal = JSON.parse(await readLocalMigration('meta/_journal.json')) as { entries: { tag: string }[] }
    const pre0004 = { ...journal, entries: journal.entries.filter(e => e.tag !== '0004_drop_auth_tables') }
    await runMigrations(client, async (name) => {
      if (name === 'meta/_journal.json') return JSON.stringify(pre0004)
      return readLocalMigration(name)
    })

    // Remplit les tables auth et des données métier réalistes
    await client.batch([
      `INSERT INTO users (id, email, name, role) VALUES ('u-1', 'owner@mich-pizza.fr', 'Owner', 'owner')`,
      `INSERT INTO magic_links (id, email, token_hash, expires_at) VALUES ('ml-1', 'owner@mich-pizza.fr', 'hash-ml', '2027-01-01T00:00:00.000Z')`,
      `INSERT INTO api_tokens (id, user_id, name, prefix, token_hash, scopes) VALUES ('tok-1', 'u-1', 'CLI', 'mich_abc', 'hash-tok', '["read","write","publish"]')`,
      `INSERT INTO settings (key, value) VALUES ('site.brand', '{"name":"Mich Pizza","shortName":"Mich","tagline":"Feu de bois"}')`,
      `INSERT INTO locations (id, slug, name, address, city, zip, lat, lng) VALUES ('loc-1', 'pignan', 'Coop', '1 Rue', 'Pignan', '34570', 43.57, 3.75)`,
      `INSERT INTO seasons (id, slug, name, is_default, priority) VALUES ('sea-1', 'hors-saison', 'Hors saison', 1, 0)`,
      `INSERT INTO schedule_slots (id, season_id, weekday, location_id, opens_at) VALUES ('slot-1', 'sea-1', 3, 'loc-1', '18:00')`,
      `INSERT INTO pizzas (id, slug, name, base_kind, base_label, price_cents) VALUES ('piz-1', 'la-margherita', 'La Margherita', 'tomate', 'Sauce tomate', 1150)`,
      `INSERT INTO changesets (id, title, status, operations, author_type, author_id, author_label) VALUES ('cs-1', 'Ancien changement', 'published', '[]', 'user', 'u-1', 'Owner')`,
      `INSERT INTO revisions (id, entity, entity_id, action, changeset_id, author_type, author_id, author_label) VALUES ('rev-1', 'pizza', 'piz-1', 'update', 'cs-1', 'token', 'tok-1', 'IA')`,
      `INSERT INTO audit_log (id, token_id, user_id, tool, ok) VALUES ('aud-1', 'tok-1', 'u-1', 'site_overview', 1)`,
    ], 'write')

    // Applique toutes les migrations restantes (dont 0004_drop_auth_tables)
    const applied = await runMigrations(client, readLocalMigration)
    expect(applied).toContain('0004_drop_auth_tables')

    const tables = await listTables(client)
    expect(tables).not.toContain('users')
    expect(tables).not.toContain('magic_links')
    expect(tables).not.toContain('api_tokens')

    // Vérifie la survie du catalogue, des horaires, des réglages, des brouillons et des révisions
    expect((await client.execute(`SELECT value FROM settings WHERE key = 'site.brand'`)).rows).toHaveLength(1)
    expect((await client.execute(`SELECT slug FROM pizzas WHERE id = 'piz-1'`)).rows[0]?.slug).toBe('la-margherita')
    expect((await client.execute(`SELECT weekday FROM schedule_slots WHERE id = 'slot-1'`)).rows[0]?.weekday).toBe(3)
    expect((await client.execute(`SELECT title, author_type FROM changesets WHERE id = 'cs-1'`)).rows[0]).toMatchObject({ title: 'Ancien changement' })
    expect((await client.execute(`SELECT entity, author_type FROM revisions WHERE id = 'rev-1'`)).rows[0]).toMatchObject({ entity: 'pizza' })
    expect((await client.execute(`SELECT tool FROM audit_log WHERE id = 'aud-1'`)).rows[0]?.tool).toBe('site_overview')

    // Réexécuter la migration ne fait rien (idempotente via __migrations)
    expect(await runMigrations(client, readLocalMigration)).toEqual([])
  })
})
