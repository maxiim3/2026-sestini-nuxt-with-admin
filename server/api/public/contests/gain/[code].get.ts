import { getPublicGainByCode } from '../../../../services/contests'

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  assertContestEnabled()
  const code = getRouterParam(event, 'code')
  if (!code) throw createError({ statusCode: 400, statusMessage: 'Code de gain manquant.' })

  const db = await readyDb()
  const gain = await getPublicGainByCode(db, code)
  if (!gain) {
    throw createError({ statusCode: 404, statusMessage: 'Code de gain introuvable.' })
  }
  return gain
})
