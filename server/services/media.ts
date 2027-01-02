import * as s from '../database/schema'
import type { Database } from '../utils/db'

export const MEDIA_MAX_BYTES = 8 * 1024 * 1024

/** Fichier refusé : `status` est le code HTTP à renvoyer */
export class MediaError extends Error {
  constructor(message: string, readonly status: 400 | 413) {
    super(message)
  }
}

export interface MediaPart { name?: string, filename?: string, data: Buffer }
type Store = (file: { filename: string, type: string, data: Buffer }) => Promise<{ url: string, pathname: string }>

/** Journalise une tentative d'import de média via l'endpoint agent */
export async function recordMediaAudit(db: Database, input: object, error?: string) {
  await db.insert(s.auditLog).values({ tokenId: null, userId: null, tool: 'upload_media', input, ok: !error, error })
}

/** Vérifie la signature du fichier plutôt que le type déclaré par le client */
function sniff(data: Buffer): string | null {
  if (data[0] === 0xFF && data[1] === 0xD8 && data[2] === 0xFF) return 'image/jpeg'
  if (data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]))) return 'image/png'
  if (data.subarray(0, 4).toString('latin1') === 'RIFF' && data.subarray(8, 12).toString('latin1') === 'WEBP') return 'image/webp'
  if (data.subarray(4, 12).toString('latin1').startsWith('ftypavi')) return 'image/avif'
  return null
}

/**
 * Range une photo dans la médiathèque (agents).
 * Champs multipart : file, alt, tags séparés par des virgules, width, height.
 */
export async function addMedia(db: Database, parts: MediaPart[] | undefined, store: Store) {
  const file = parts?.find(p => p.name === 'file' && p.filename)
  const type = file ? sniff(file.data) : null
  if (!file || !type) throw new MediaError('Formats acceptés : JPEG, PNG, WebP, AVIF', 400)
  if (file.data.length > MEDIA_MAX_BYTES) throw new MediaError('Image trop lourde (8 Mo maximum)', 413)
  const field = (name: string) => parts?.find(p => p.name === name)?.data.toString('utf8').trim() || null

  const stored = await store({ filename: file.filename!, type, data: file.data })
  const [row] = await db.insert(s.media).values({
    url: stored.url,
    pathname: stored.pathname,
    alt: field('alt'),
    contentType: type,
    width: Number(field('width')) || null,
    height: Number(field('height')) || null,
    tags: (field('tags') ?? '').split(',').map(t => t.trim()).filter(Boolean),
  }).returning()
  return row!
}
