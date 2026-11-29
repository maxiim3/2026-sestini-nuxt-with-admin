import { verifyPrizeCode } from '../../../services/contests'

export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const query = getQuery(event)
  const code = typeof query.code === 'string' ? query.code : ''
  if (!code.trim()) {
    throw createError({ statusCode: 400, statusMessage: 'Veuillez saisir un code (format XXXX-XXXX).' })
  }
  const db = await readyDb()
  return verifyPrizeCode(db, code)
})
