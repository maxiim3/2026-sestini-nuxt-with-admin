import { DEFAULT_BRAND } from '../../../shared/domain/brand'
import { subscribeEmail, subscribeSchema } from '../../services/subscribers'

const WINDOW_MS = 10 * 60 * 1000
const MAX_REQUESTS = 5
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
  const ip = getRequestIP(event, { xForwardedFor: true }) ?? 'unknown'
  checkRateLimit(ip)

  const raw = await readBody(event)
  const parsed = subscribeSchema.safeParse(raw)
  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: parsed.error.issues[0]?.message ?? 'Données invalides',
    })
  }

  // Honeypot anti-bot rempli silencieusement ignoré
  if (parsed.data.website && parsed.data.website.trim().length > 0) {
    return { ok: true, status: 'subscribed' as const }
  }

  const db = await readyDb()
  const result = await subscribeEmail(db, parsed.data)

  if (result.status !== 'already_subscribed') {
    const origin = getRequestURL(event).origin
    const unsubscribeUrl = `${origin}/api/public/unsubscribe?token=${encodeURIComponent(result.unsubscribeToken)}`
    try {
      await sendMail({
        to: result.email,
        subject: `Bienvenue dans le Club du Camion · ${DEFAULT_BRAND.name}`,
        text: [
          'Merci pour votre inscription !',
          '',
          'Vous recevrez nos prochaines cartes de saison, la Pizza du Moment et les informations importantes du camion.',
          '',
          `Pour vous désinscrire à tout moment : ${unsubscribeUrl}`,
        ].join('\n'),
        html: [
          '<p>Merci pour votre inscription au <strong>Club du Camion</strong> !</p>',
          '<p>Vous recevrez nos prochaines cartes de saison, la Pizza du Moment et les informations importantes du camion.</p>',
          `<p style="color:#666;font-size:13px;">Pour vous désinscrire à tout moment : <a href="${unsubscribeUrl}">Se désinscrire</a></p>`,
        ].join(''),
      })
    }
    catch (err) {
      // L'inscription en base reste acquise même si l'envoi de bienvenue échoue
      console.warn('[subscribe] Envoi e-mail de confirmation échoué :', err)
    }
  }

  return { ok: true, status: result.status }
})
