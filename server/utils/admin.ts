import type { H3Event } from 'h3'
import { eq } from 'drizzle-orm'
import * as s from '../database/schema'
import type { Actor } from '../services/operations'

/**
 * Exige une session admin valide et renvoie l'auteur pour l'historique.
 * Le cookie ne suffit pas : la personne et son rôle sont relus en base, pour
 * qu'un retrait prenne effet aussitôt.
 */
export async function requireAdmin(event: H3Event): Promise<{ user: { id: string, email: string, name: string | null, role: 'owner' | 'editor' }, actor: Actor }> {
  const session = await requireUserSession(event)
  const [user] = await (await readyDb()).select({ id: s.users.id, email: s.users.email, name: s.users.name, role: s.users.role })
    .from(s.users).where(eq(s.users.id, session.user.id))
  if (!user) {
    await clearUserSession(event)
    throw createError({ statusCode: 401, statusMessage: 'Accès retiré' })
  }
  return { user, actor: { type: 'user', id: user.id, label: user.name ?? user.email, role: user.role } }
}

export async function requireOwner(event: H3Event) {
  const ctx = await requireAdmin(event)
  if (ctx.user.role !== 'owner') throw createError({ statusCode: 403, statusMessage: 'Réservé au propriétaire' })
  return ctx
}

/** Convertit les erreurs métier en 400 lisibles */
export function asHttpError(error: unknown): never {
  if (error && typeof error === 'object' && 'statusCode' in error) throw error
  const message = error instanceof Error ? error.message : String(error)
  throw createError({ statusCode: 400, statusMessage: message.slice(0, 300), data: { message } })
}
