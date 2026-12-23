import { addMedia, MediaError } from '../../../services/media'

/** Import d'une photo depuis l'atelier */
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  try {
    return await addMedia(await readyDb(), await readMultipartFormData(event), storeMedia)
  }
  catch (error) {
    if (error instanceof MediaError) throw createError({ statusCode: error.status, statusMessage: error.message })
    throw error
  }
})
