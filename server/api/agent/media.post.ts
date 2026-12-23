import * as s from '../../database/schema'
import { addMedia, MediaError } from '../../services/media'

/**
 * Import d'une photo par un agent (jeton MCP, portée « write »).
 * La photo rejoint la médiathèque sans rien changer au site : l'associer à une
 * pizza passe par les opérations, donc par un brouillon ou une publication.
 */
export default defineEventHandler(async (event) => {
  const auth = await authenticateMcp(event)
  if (!auth) throw createError({ statusCode: 401, statusMessage: 'Jeton invalide', data: { message: 'Jeton MCP invalide, expiré ou révoqué' } })

  const db = await readyDb()
  const audit = (input: object, error?: string) => db.insert(s.auditLog).values({ tokenId: auth.tokenId, userId: auth.userId, tool: 'upload_media', input, ok: !error, error })
  try {
    // Avant de lire le fichier : un jeton de lecture ne fait pas travailler le serveur
    requireScope(auth, 'write')
  }
  catch (error) {
    const message = (error as Error).message
    await audit({}, message)
    throw createError({ statusCode: 403, statusMessage: 'Permission manquante', data: { message } })
  }

  const parts = await readMultipartFormData(event)
  const file = parts?.find(p => p.name === 'file')
  const input = { filename: file?.filename ?? null, bytes: file?.data.length ?? 0 }
  try {
    const media = await addMedia(db, parts, storeMedia)
    await audit({ ...input, mediaId: media.id })
    return media
  }
  catch (error) {
    await audit(input, error instanceof Error ? error.message : String(error))
    if (error instanceof MediaError) throw createError({ statusCode: error.status, statusMessage: 'Photo refusée', data: { message: error.message } })
    throw error
  }
})
