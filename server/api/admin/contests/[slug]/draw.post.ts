import { buildWinnerEmail, drawAdminContest } from '../../../../services/contests'

export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const slug = getRouterParam(event, 'slug')
  if (!slug) throw createError({ statusCode: 400, statusMessage: 'Jeu introuvable.' })

  const db = await readyDb()
  const result = await drawAdminContest(db, slug)
  if (!result) throw createError({ statusCode: 404, statusMessage: 'Jeu introuvable.' })

  let emailsSent = 0
  let emailsFailed = 0

  if (!result.alreadyDrawn && result.winners.length > 0) {
    const origin = getRequestURL(event).origin
    for (const winner of result.winners) {
      const gainUrl = `${origin}/gain/${encodeURIComponent(winner.prizeCode)}`
      const mail = buildWinnerEmail({
        to: winner.email,
        firstName: winner.firstName,
        contestTitle: result.contest.title,
        villageLabel: winner.villageLabel,
        prizeLabel: winner.prizeLabel,
        prizeCode: winner.prizeCode,
        gainUrl,
        prizeValidUntil: result.contest.prizeValidUntil,
      })
      try {
        await sendMail(mail)
        emailsSent++
      }
      catch (err) {
        emailsFailed++
        console.warn(`[contests] Échec d'envoi du gain à ${winner.email} :`, err)
      }
    }
  }

  return {
    alreadyDrawn: result.alreadyDrawn,
    drawnAt: result.contest.drawnAt,
    winnersCount: result.winners.length,
    emailsSent,
    emailsFailed,
    winners: result.winners,
  }
})
