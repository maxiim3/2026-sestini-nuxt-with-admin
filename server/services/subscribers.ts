import { desc, eq } from 'drizzle-orm'
import { z } from 'zod'
import * as s from '../database/schema'
import { randomToken } from '../utils/crypto'
import type { Database } from '../utils/db'

export const PREFERRED_CITIES = ['pignan', 'vic-la-gardiole', 'villeneuve-les-maguelone'] as const

export const subscribeSchema = z.object({
  email: z.string().trim().toLowerCase().email('Adresse e-mail invalide').max(254),
  preferredCity: z.enum(PREFERRED_CITIES).nullable().optional(),
  source: z.string().trim().min(1).max(60).optional(),
  website: z.string().max(200).optional(),
})

export type SubscribeInput = z.infer<typeof subscribeSchema>

export type SubscribeResult
  = | { status: 'subscribed' | 'reactivated', email: string, unsubscribeToken: string }
    | { status: 'already_subscribed', email: string }

/** Inscrit une adresse e-mail de manière idempotente (ou réactive une inscription annulée) */
export async function subscribeEmail(db: Database, input: SubscribeInput): Promise<SubscribeResult> {
  const email = input.email.trim().toLowerCase()
  const preferredCity = input.preferredCity ?? null
  const source = input.source ?? 'home'
  const now = new Date().toISOString()

  const [existing] = await db.select().from(s.newsletterSubscribers).where(eq(s.newsletterSubscribers.email, email))
  if (existing) {
    if (existing.status === 'active') {
      if (preferredCity && preferredCity !== existing.preferredCity) {
        await db.update(s.newsletterSubscribers).set({ preferredCity }).where(eq(s.newsletterSubscribers.id, existing.id))
      }
      return { status: 'already_subscribed', email }
    }
    const token = randomToken(24)
    await db.update(s.newsletterSubscribers).set({
      status: 'active',
      preferredCity: preferredCity ?? existing.preferredCity,
      source,
      unsubscribeToken: token,
      consentAt: now,
    }).where(eq(s.newsletterSubscribers.id, existing.id))
    return { status: 'reactivated', email, unsubscribeToken: token }
  }

  const token = randomToken(24)
  await db.insert(s.newsletterSubscribers).values({
    email,
    preferredCity,
    source,
    status: 'active',
    unsubscribeToken: token,
    consentAt: now,
  })
  return { status: 'subscribed', email, unsubscribeToken: token }
}

/** Désinscrit un abonné à partir de son jeton unique */
export async function unsubscribeByToken(db: Database, token: string): Promise<boolean> {
  const clean = token.trim()
  if (!clean) return false
  const [existing] = await db.select({ id: s.newsletterSubscribers.id })
    .from(s.newsletterSubscribers)
    .where(eq(s.newsletterSubscribers.unsubscribeToken, clean))
  if (!existing) return false

  await db.update(s.newsletterSubscribers)
    .set({ status: 'unsubscribed' })
    .where(eq(s.newsletterSubscribers.id, existing.id))
  return true
}

export async function listSubscribers(db: Database) {
  return db.select({
    id: s.newsletterSubscribers.id,
    email: s.newsletterSubscribers.email,
    preferredCity: s.newsletterSubscribers.preferredCity,
    source: s.newsletterSubscribers.source,
    status: s.newsletterSubscribers.status,
    consentAt: s.newsletterSubscribers.consentAt,
    createdAt: s.newsletterSubscribers.createdAt,
  }).from(s.newsletterSubscribers).orderBy(desc(s.newsletterSubscribers.createdAt))
}

function csvCell(value: string | null | undefined): string {
  const raw = value ?? ''
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw
  return `"${safe.replace(/"/g, '""')}"`
}

export function subscribersToCsv(rows: Awaited<ReturnType<typeof listSubscribers>>): string {
  const header = 'email,preferred_city,source,status,consent_at,created_at'
  const lines = rows.map(r => [
    csvCell(r.email),
    csvCell(r.preferredCity),
    csvCell(r.source),
    csvCell(r.status),
    csvCell(r.consentAt),
    csvCell(r.createdAt),
  ].join(','))
  return [header, ...lines].join('\n')
}
