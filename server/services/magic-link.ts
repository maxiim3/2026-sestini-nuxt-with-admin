import { and, eq, gt, sql } from 'drizzle-orm'
import { DEFAULT_BRAND } from '../../shared/domain/brand'
import * as s from '../database/schema'
import { randomToken, sha256 } from '../utils/crypto'
import type { Database } from '../utils/db'
import { escapeHtml, type Mail, type MailContext } from '../utils/mailer'

const TTL_MINUTES = 15
const MAX_PER_WINDOW = 3

/**
 * Envoie un lien de connexion à un utilisateur autorisé.
 * Une adresse inconnue donne aussi `accepted`, pour ne pas révéler la liste des utilisateurs.
 */
export async function requestMagicLink(
  db: Database,
  { email, redirect }: { email: string, redirect?: string },
  { mailer, origin }: MailContext,
): Promise<'accepted' | 'rate_limited'> {
  const [user] = await db.select().from(s.users).where(eq(s.users.email, email))
  if (!user) return 'accepted'

  const since = new Date(Date.now() - TTL_MINUTES * 60_000).toISOString()
  const [recent] = await db.select({ n: sql<number>`count(*)` }).from(s.magicLinks)
    .where(and(eq(s.magicLinks.email, email), gt(s.magicLinks.createdAt, since)))
  if ((recent?.n ?? 0) >= MAX_PER_WINDOW) return 'rate_limited'

  const token = randomToken()
  await db.insert(s.magicLinks).values({
    email,
    tokenHash: await sha256(token),
    redirect: redirect ?? '/atelier',
    expiresAt: new Date(Date.now() + TTL_MINUTES * 60_000).toISOString(),
  })

  await mailer.send(magicLinkEmail(email, user.name ?? '', `${origin}/api/auth/verify?token=${token}`))
  return 'accepted'
}

function magicLinkEmail(to: string, name: string, url: string): Mail {
  return {
    to,
    subject: `Connexion à l'atelier ${DEFAULT_BRAND.name}`,
    text: `Bonjour ${name},\n\nVoici votre lien de connexion (valable ${TTL_MINUTES} minutes, utilisable une seule fois) :\n${url}\n\nSi vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail.`,
    html: `<div style="font-family:Inter,Arial,sans-serif;max-width:480px;margin:auto;padding:32px;background:#0e1011;color:#fcf7ee;border-radius:16px">
<p style="letter-spacing:.28em;text-transform:uppercase;font-size:12px;color:#e0aa3e;margin:0 0 16px">${DEFAULT_BRAND.name} · Atelier</p>
<p>Bonjour ${escapeHtml(name)},</p>
<p>Voici votre lien de connexion, valable ${TTL_MINUTES} minutes et utilisable une seule fois.</p>
<p style="margin:28px 0"><a href="${escapeHtml(url)}" style="background:#e0aa3e;color:#0e1011;padding:14px 22px;border-radius:999px;text-decoration:none;font-weight:600">Se connecter</a></p>
<p style="font-size:12px;color:#a9a49b">Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail.</p></div>`,
  }
}
