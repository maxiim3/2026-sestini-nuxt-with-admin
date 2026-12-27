import { z } from 'zod'
import { requestMagicLink } from '../../services/magic-link'

const body = z.object({
  email: z.string().email().transform(v => v.trim().toLowerCase()),
  redirect: z.string().startsWith('/atelier').optional(),
})

/**
 * Demande de lien magique. Répond toujours la même chose, que l'adresse soit
 * autorisée ou non, pour ne pas révéler la liste des utilisateurs.
 */
export default defineEventHandler(async (event) => {
  const input = await readValidatedBody(event, body.parse)
  // Le lien garde l'adresse de la requête : la connexion marche sur chaque domaine et sur les previews
  const context = { mailer: useMailer(), origin: getRequestURL(event).origin }
  if (await requestMagicLink(await readyDb(), input, context) === 'rate_limited') {
    throw createError({ statusCode: 429, statusMessage: 'Trop de demandes. Réessayez dans quelques minutes.' })
  }
  return { ok: true, message: 'Si cette adresse est autorisée, un lien de connexion vient d\'être envoyé.' }
})
