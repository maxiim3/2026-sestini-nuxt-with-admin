import type { H3Event } from 'h3'
import type { z } from 'zod'
import { createHttpError } from './http'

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

export function getClientIp(request: Request, fallback = 'unknown'): string {
  const forwarded = request.headers.get('x-forwarded-for')?.split(',', 1)[0]?.trim()
  if (forwarded) return forwarded
  const realIp = request.headers.get('x-real-ip')?.trim()
  if (realIp) return realIp
  return fallback
}

export function assertRequestRateLimit(request: Request, limit: ReturnType<typeof createRateLimit>, fallbackIp?: string): void {
  if (!limit.allow(getClientIp(request, fallbackIp))) {
    throw createHttpError(429, 'Trop de tentatives. Réessayez dans quelques minutes.')
  }
}

/** Lit un formulaire JSON public (Web Standard). Renvoie `null` quand un robot a rempli le champ piège `website`. */
export async function readPublicJsonForm<T extends { website?: string }>(request: Request, schema: z.ZodType<T>): Promise<T | null> {
  let body: unknown
  try {
    body = await request.json()
  }
  catch {
    throw createHttpError(400, 'Corps JSON invalide.')
  }
  const parsed = schema.safeParse(body)
  if (!parsed.success) {
    throw createHttpError(400, parsed.error.issues[0]?.message ?? 'Données invalides.')
  }
  return parsed.data.website?.trim() ? null : parsed.data
}

/** Adaptateur H3 conservé jusqu'au retrait de Nuxt (#96). */
export function assertRateLimit(event: H3Event, limit: ReturnType<typeof createRateLimit>): void {
  if (!limit.allow(getRequestIP(event, { xForwardedFor: true }) ?? 'unknown')) {
    throw createHttpError(429, 'Trop de tentatives. Réessayez dans quelques minutes.')
  }
}

/** Adaptateur H3 conservé jusqu'au retrait de Nuxt (#96). */
export async function readPublicForm<T extends { website?: string }>(event: H3Event, schema: z.ZodType<T>): Promise<T | null> {
  const parsed = schema.safeParse(await readBody(event))
  if (!parsed.success) {
    throw createHttpError(400, parsed.error.issues[0]?.message ?? 'Données invalides.')
  }
  return parsed.data.website?.trim() ? null : parsed.data
}
