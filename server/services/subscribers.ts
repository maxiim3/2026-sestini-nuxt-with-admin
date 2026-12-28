import { desc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { DEFAULT_BRAND } from '../../shared/domain/brand'
import * as s from '../database/schema'
import { randomToken } from '../utils/crypto'
import type { Database } from '../utils/db'
import { escapeHtml, type Mail, type MailContext } from '../utils/mailer'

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

/** Inscription depuis le site : enregistre l'adresse, puis envoie la bienvenue avec le lien de désinscription. */
export async function joinNewsletter(db: Database, input: SubscribeInput, { mailer, origin }: MailContext): Promise<SubscribeResult['status']> {
  const result = await subscribeEmail(db, input)
  if (result.status !== 'already_subscribed') {
    try {
      await mailer.send(welcomeEmail(result.email, `${origin}/api/public/unsubscribe?token=${encodeURIComponent(result.unsubscribeToken)}`))
    }
    catch (err) {
      // L'inscription en base reste acquise même si l'envoi de bienvenue échoue
      console.warn('[subscribe] Envoi e-mail de confirmation échoué :', err)
    }
  }
  return result.status
}

function welcomeEmail(to: string, unsubscribeUrl: string): Mail {
  return {
    to,
    subject: `Bienvenue dans le Club du Camion · ${DEFAULT_BRAND.name}`,
    text: [
      'Merci pour votre inscription !',
      '',
      'Vous recevrez nos prochaines cartes de saison, la Pizza du Moment et les informations importantes du camion.',
      '',
      `Pour vous désinscrire à tout moment : ${unsubscribeUrl}`,
    ].join('\n'),
    html: [
      '<p>Merci pour votre inscription au <strong>Club du Camion</strong> !</p>',
      '<p>Vous recevrez nos prochaines cartes de saison, la Pizza du Moment et les informations importantes du camion.</p>',
      `<p style="color:#666;font-size:13px;">Pour vous désinscrire à tout moment : <a href="${escapeHtml(unsubscribeUrl)}">Se désinscrire</a></p>`,
    ].join(''),
  }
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
