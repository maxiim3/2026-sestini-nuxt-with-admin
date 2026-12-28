import { loadSettings } from '../services/catalog'

/** Raccourci PWA « Appeler » : redirige vers le numéro */
export default defineEventHandler(async (event) => {
  const { phoneE164 } = await loadSettings(await readyDb())
  return sendRedirect(event, `tel:${phoneE164}`, 302)
})
