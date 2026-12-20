import { confirmContestParticipation } from '../../../../services/contests'

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  assertContestEnabled()
  const token = getRouterParam(event, 'token')
  if (!token) throw createError({ statusCode: 400, statusMessage: 'Lien de confirmation manquant.' })

  const db = await readyDb()
  const result = await confirmContestParticipation(db, token)
  if (result.status === 'invalid') {
    throw createError({ statusCode: 404, statusMessage: 'Lien de confirmation invalide ou expiré.' })
  }
  return result
})
