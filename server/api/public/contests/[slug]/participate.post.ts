import { participateInContest, participateSchema } from '../../../../services/contests'

const limit = createRateLimit(10)

const ERROR_STATUS = { not_found: 404, not_open: 409, invalid: 400, plus_alias: 400, disposable: 400, mail_failed: 502 }

const MESSAGES = {
  created: 'Un e-mail de confirmation vient de vous être envoyé. Cliquez sur le lien reçu pour valider votre participation.',
  resent: 'Un nouvel e-mail de confirmation vient de vous être envoyé. Vérifiez votre boîte de réception (et vos courriers indésirables).',
  cooldown: 'Un e-mail de confirmation vient déjà de vous être envoyé. Vérifiez votre boîte de réception (et vos courriers indésirables) avant de réessayer dans quelques minutes.',
}

export default defineEventHandler(async (event) => {
  assertContestEnabled()
  assertRateLimit(event, limit)

  const slug = getRouterParam(event, 'slug')
  if (!slug) throw createError({ statusCode: 400, statusMessage: 'Jeu introuvable.' })

  const input = await readPublicForm(event, participateSchema)
  if (!input) {
    return { ok: true, status: 'pending_confirmation' as const, message: 'Un e-mail de confirmation vient de vous être envoyé.' }
  }

  const result = await participateInContest(await readyDb(), slug, input, publicMailContext(getRequestURL(event)))
  if (!result.ok) throw createError({ statusCode: ERROR_STATUS[result.code], statusMessage: result.message })

  if (result.status === 'already_confirmed') {
    return { ok: true, status: result.status, message: 'Votre participation est déjà confirmée pour ce jeu.' }
  }
  return { ok: true, status: 'pending_confirmation' as const, message: MESSAGES[result.status] }
})
