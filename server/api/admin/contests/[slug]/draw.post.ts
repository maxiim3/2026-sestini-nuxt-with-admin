import { drawAdminContest } from '../../../../services/contests'

export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const slug = getRouterParam(event, 'slug')
  if (!slug) throw createError({ statusCode: 400, statusMessage: 'Jeu introuvable.' })

  const result = await drawAdminContest(await readyDb(), slug, publicMailContext(getRequestURL(event)))
  if (!result) throw createError({ statusCode: 404, statusMessage: 'Jeu introuvable.' })
  if (!result.ok) throw createError({ statusCode: 409, statusMessage: result.message })

  const { alreadyDrawn, drawnAt, winnersCount, emailsSent, emailsFailed } = result
  return { alreadyDrawn, drawnAt, winnersCount, emailsSent, emailsFailed }
})
