import { waitUntil } from '@vercel/functions'
import { loadPublicSnapshot, type PublicSnapshot } from '../services/catalog'

/** Données publiques du site, ou 503 si la base ne répond pas à temps */
export async function readPublicSnapshot(): Promise<PublicSnapshot> {
  let timer: NodeJS.Timeout | undefined
  try {
    const ready = readyDb()
    // Hors délai, l'initialisation doit pouvoir se terminer après la réponse
    waitUntil(ready.catch(() => {}))
    return await Promise.race([
      ready.then(() => loadPublicSnapshot(usePublicDb())),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`pas de réponse en ${PUBLIC_READ_TIMEOUT_MS} ms`)), PUBLIC_READ_TIMEOUT_MS)
      }),
    ])
  }
  catch (cause) {
    console.error('[db] données publiques indisponibles', cause)
    throw createError({ statusCode: 503, statusMessage: 'Site momentanément indisponible', cause })
  }
  finally {
    clearTimeout(timer)
  }
}
