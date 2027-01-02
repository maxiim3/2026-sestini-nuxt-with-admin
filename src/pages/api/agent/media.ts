import type { APIRoute } from 'astro'
import { addMedia, MEDIA_MAX_BYTES, MediaError, type MediaPart, recordMediaAudit } from '../../../../server/services/media'
import { readyDb } from '../../../../server/utils/db-ready'
import { jsonResponse } from '../../../../server/utils/http'
import { authenticateMcpRequest } from '../../../../server/utils/mcp-auth'
import { storeMedia } from '../../../../server/utils/storage'

export const prerender = false

const NO_STORE = { 'Cache-Control': 'no-store' }
const MULTIPART_OVERHEAD_BYTES = 64 * 1024

async function formDataToParts(form: FormData): Promise<MediaPart[]> {
  const parts: MediaPart[] = []
  for (const [name, value] of form.entries()) {
    if (typeof value === 'string') {
      parts.push({ name, data: Buffer.from(value, 'utf8') })
    }
    else {
      parts.push({
        name,
        filename: value.name || 'upload',
        data: Buffer.from(await value.arrayBuffer()),
      })
    }
  }
  return parts
}

/**
 * Import d'une photo via le jeton Bearer unique (`MICH_MCP_TOKEN`).
 * Authentification exigée sur toutes les méthodes HTTP.
 */
export const ALL: APIRoute = async ({ request }) => {
  const authResult = authenticateMcpRequest(request)
  if ('response' in authResult) return authResult.response

  if (request.method !== 'POST') {
    return jsonResponse(
      { error: 'Méthode non autorisée : utilisez POST (multipart/form-data, champ file).' },
      { status: 405, headers: { ...NO_STORE, Allow: 'POST' } },
    )
  }

  const db = await readyDb()
  const audit = (input: object, error?: string) => recordMediaAudit(db, input, error)

  const rawLength = request.headers.get('content-length')
  if (rawLength !== null) {
    const contentLength = Number(rawLength)
    if (Number.isFinite(contentLength) && contentLength > MEDIA_MAX_BYTES + MULTIPART_OVERHEAD_BYTES) {
      const message = 'Image trop lourde (8 Mo maximum)'
      await audit({ filename: null, bytes: contentLength }, message)
      return jsonResponse({ error: message }, { status: 413, headers: NO_STORE })
    }
  }

  let parts: MediaPart[]
  try {
    parts = await formDataToParts(await request.formData())
  }
  catch {
    await audit({ filename: null, bytes: 0 }, 'Formulaire multipart invalide')
    return jsonResponse({ error: 'Formulaire multipart invalide.' }, { status: 400, headers: NO_STORE })
  }

  const file = parts.find(p => p.name === 'file')
  const input = { filename: file?.filename ?? null, bytes: file?.data.length ?? 0 }

  try {
    const media = await addMedia(db, parts, storeMedia)
    await audit({ ...input, mediaId: media.id })
    return jsonResponse(media, { status: 200, headers: NO_STORE })
  }
  catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    await audit(input, message)
    if (error instanceof MediaError) {
      return jsonResponse({ error: message }, { status: error.status, headers: NO_STORE })
    }
    throw error
  }
}
