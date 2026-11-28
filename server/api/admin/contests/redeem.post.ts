import { redeemCodeSchema, redeemPrizeCode } from '../../../services/contests'

export default defineEventHandler(async (event) => {
  const { actor } = await requireAdmin(event)
  const raw = await readBody(event)
  const parsed = redeemCodeSchema.safeParse(raw)
  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: parsed.error.issues[0]?.message ?? 'Code invalide.',
    })
  }

  const db = await readyDb()
  const result = await redeemPrizeCode(db, parsed.data.code, actor.label)
  if (!result.ok) {
    const statusCode = result.reason === 'not_found' ? 404 : 409
    throw createError({ statusCode, statusMessage: result.message, data: { reason: result.reason, entry: result.entry } })
  }
  return result
})
