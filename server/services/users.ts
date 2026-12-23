import { and, eq, ne } from 'drizzle-orm'
import * as s from '../database/schema'
import type { Database } from '../utils/db'

/**
 * Retire une personne de l'atelier : ses jetons et liens de connexion partent avec
 * elle, et ses sessions tombent à la requête suivante (requireAdmin relit la base).
 */
export async function removeUser(db: Database, id: string) {
  return db.transaction(async (tx) => {
    const [user] = await tx.select().from(s.users).where(eq(s.users.id, id))
    if (!user) throw new Error('Utilisateur introuvable')
    if (user.role === 'owner') {
      const others = await tx.select({ id: s.users.id }).from(s.users).where(and(eq(s.users.role, 'owner'), ne(s.users.id, id)))
      if (!others.length) throw new Error('Impossible de retirer le dernier propriétaire')
    }
    await tx.delete(s.apiTokens).where(eq(s.apiTokens.userId, id))
    await tx.delete(s.magicLinks).where(eq(s.magicLinks.email, user.email))
    await tx.delete(s.users).where(eq(s.users.id, id))
    return user
  })
}
