import { CONTEST_VILLAGE_LABELS } from '../../../../../shared/domain/contest'
import { buildConfirmationEmail, participateInContest, participateSchema } from '../../../../services/contests'

const WINDOW_MS = 10 * 60 * 1000
const MAX_REQUESTS = 10
const hits = new Map<string, number[]>()

function checkRateLimit(ip: string) {
  const now = Date.now()
  const recent = (hits.get(ip) ?? []).filter(ts => now - ts < WINDOW_MS)
  if (recent.length >= MAX_REQUESTS) {
    throw createError({ statusCode: 429, statusMessage: 'Trop de tentatives. Réessayez dans quelques minutes.' })
  }
  recent.push(now)
  hits.set(ip, recent)
}

export default defineEventHandler(async (event) => {
  assertContestEnabled()
  const ip = getRequestIP(event, { xForwardedFor: true }) ?? 'unknown'
  checkRateLimit(ip)

  const slug = getRouterParam(event, 'slug')
  if (!slug) throw createError({ statusCode: 400, statusMessage: 'Jeu introuvable.' })

  const raw = await readBody(event)
  const parsed = participateSchema.safeParse(raw)
  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: parsed.error.issues[0]?.message ?? 'Données invalides.',
    })
  }

  // Honeypot anti-bot : réponse neutre sans rien enregistrer
  if (parsed.data.website && parsed.data.website.trim().length > 0) {
    return {
      ok: true,
      status: 'pending_confirmation' as const,
      message: 'Un e-mail de confirmation vient de vous être envoyé.',
    }
  }

  const db = await readyDb()
  const result = await participateInContest(db, slug, parsed.data)

  if (!result.ok) {
    const statusCode = result.code === 'not_found' ? 404 : result.code === 'not_open' ? 409 : 400
    throw createError({ statusCode, statusMessage: result.message })
  }

  if (result.status === 'already_confirmed') {
    return {
      ok: true,
      status: 'already_confirmed' as const,
      message: 'Votre participation est déjà confirmée pour ce jeu.',
    }
  }

  if (result.status !== 'created' && result.status !== 'resent') {
    return {
      ok: true,
      status: 'pending_confirmation' as const,
      message: 'Un e-mail de confirmation vient déjà de vous être envoyé. Vérifiez votre boîte de réception (et vos courriers indésirables) avant de réessayer dans quelques minutes.',
    }
  }

  const origin = process.env.VERCEL_ENV === 'production'
    ? 'https://www.sestini-pizza.fr'
    : getRequestURL(event).origin
  const confirmUrl = `${origin}/confirmer/${encodeURIComponent(result.confirmToken)}`
  const mail = buildConfirmationEmail({
    to: result.email,
    firstName: result.firstName,
    contestTitle: result.contest.title,
    villageLabel: CONTEST_VILLAGE_LABELS[result.village],
    confirmUrl,
    endsAt: result.contest.endsAt,
  })

  const sent = await sendMail(mail)
  if (!sent.delivered && process.env.VERCEL) {
    throw createError({
      statusCode: 502,
      statusMessage: 'L’envoi de l’e-mail de confirmation est momentanément indisponible. Réessayez dans quelques minutes.',
    })
  }

  return {
    ok: true,
    status: 'pending_confirmation' as const,
    message: result.status === 'resent'
      ? 'Un nouvel e-mail de confirmation vient de vous être envoyé. Vérifiez votre boîte de réception (et vos courriers indésirables).'
      : 'Un e-mail de confirmation vient de vous être envoyé. Cliquez sur le lien reçu pour valider votre participation.',
  }
})
