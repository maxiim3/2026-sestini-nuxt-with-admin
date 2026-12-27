import type { H3Event } from 'h3'
import type { z } from 'zod'

const WINDOW_MS = 10 * 60 * 1000
const MAX_CLIENTS = 10_000

/** Limite par client sur dix minutes. La mémoire reste bornée : les entrées expirées partent, puis les plus anciennes. */
export function createRateLimit(maxRequests: number, maxClients = MAX_CLIENTS) {
  /** Rangés du moins au plus récemment actif */
  const hits = new Map<string, number[]>()

  return {
    get size() {
      return hits.size
    },
    allow(client: string, now = Date.now()): boolean {
      for (const [key, times] of hits) {
        if (now - times.at(-1)! < WINDOW_MS) break
        hits.delete(key)
      }

      const recent = (hits.get(client) ?? []).filter(at => now - at < WINDOW_MS)
      if (recent.length >= maxRequests) return false

      hits.delete(client)
      if (hits.size >= maxClients) hits.delete(hits.keys().next().value!)
      hits.set(client, [...recent, now])
      return true
    },
  }
}

export function assertRateLimit(event: H3Event, limit: ReturnType<typeof createRateLimit>): void {
  if (!limit.allow(getRequestIP(event, { xForwardedFor: true }) ?? 'unknown')) {
    throw createError({ statusCode: 429, statusMessage: 'Trop de tentatives. Réessayez dans quelques minutes.' })
  }
}

/** Lit un formulaire public. Renvoie `null` quand un robot a rempli le champ piège `website`. */
export async function readPublicForm<T extends { website?: string }>(event: H3Event, schema: z.ZodType<T>): Promise<T | null> {
  const parsed = schema.safeParse(await readBody(event))
  if (!parsed.success) {
    throw createError({ statusCode: 400, statusMessage: parsed.error.issues[0]?.message ?? 'Données invalides.' })
  }
  return parsed.data.website?.trim() ? null : parsed.data
}
