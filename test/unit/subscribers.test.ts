import { readFile } from 'node:fs/promises'
import { createClient } from '@libsql/client'
import { drizzle } from 'drizzle-orm/libsql'
import { beforeEach, describe, expect, it } from 'vitest'
import { runMigrations } from '../../server/database/migrate'
import * as schema from '../../server/database/schema'
import {
  listSubscribers,
  subscribeEmail,
  subscribeSchema,
  subscribersToCsv,
  unsubscribeByToken,
} from '../../server/services/subscribers'

async function freshDb() {
  const client = createClient({ url: ':memory:' })
  await runMigrations(client, name => readFile(new URL(`../../server/database/migrations/${name}`, import.meta.url), 'utf8'))
  return drizzle(client, { schema })
}

describe('collecte d’emails', () => {
  let db: Awaited<ReturnType<typeof freshDb>>
  beforeEach(async () => {
    db = await freshDb()
  })

  it('inscrit une nouvelle adresse normalisée avec sa ville préférée', async () => {
    const res = await subscribeEmail(db, {
      email: '  Client.Test@Example.COM ',
      preferredCity: 'pignan',
      source: 'home_club',
    })
    expect(res.status).toBe('subscribed')
    expect(res.email).toBe('client.test@example.com')

    const rows = await listSubscribers(db)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({
      email: 'client.test@example.com',
      preferredCity: 'pignan',
      source: 'home_club',
      status: 'active',
    })
  })

  it('reste idempotent sur un doublon actif et met à jour la ville si fournie', async () => {
    await subscribeEmail(db, { email: 'client@example.com', preferredCity: 'pignan' })
    const second = await subscribeEmail(db, { email: 'CLIENT@example.com', preferredCity: 'vic-la-gardiole' })
    expect(second.status).toBe('already_subscribed')

    const rows = await listSubscribers(db)
    expect(rows).toHaveLength(1)
    expect(rows[0]?.preferredCity).toBe('vic-la-gardiole')
  })

  it('désinscrit par jeton et permet la réinscription', async () => {
    const first = await subscribeEmail(db, { email: 'client@example.com' })
    if (first.status === 'already_subscribed') throw new Error('expected token')

    expect(await unsubscribeByToken(db, 'jeton-inconnu')).toBe(false)
    expect(await unsubscribeByToken(db, first.unsubscribeToken)).toBe(true)

    let rows = await listSubscribers(db)
    expect(rows[0]?.status).toBe('unsubscribed')

    const again = await subscribeEmail(db, { email: 'client@example.com', source: 'modal' })
    expect(again.status).toBe('reactivated')
    rows = await listSubscribers(db)
    expect(rows[0]?.status).toBe('active')
    expect(rows[0]?.source).toBe('modal')
  })

  it('rejette une adresse invalide et neutralise les cellules CSV dangereuses', async () => {
    expect(subscribeSchema.safeParse({ email: 'pas-un-email' }).success).toBe(false)
    await subscribeEmail(db, { email: 'ok@example.com', source: '=SUM(A1)' })
    const csv = subscribersToCsv(await listSubscribers(db))
    expect(csv).toContain('"\'=SUM(A1)"')
    expect(csv.split('\n')).toHaveLength(2)
  })
})
