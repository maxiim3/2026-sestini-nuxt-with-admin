import { updateAdminContest, updateContestSchema } from '../../../services/contests'

export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const slug = getRouterParam(event, 'slug')
  if (!slug) throw createError({ statusCode: 400, statusMessage: 'Jeu introuvable.' })

  const raw = await readBody(event)
  const parsed = updateContestSchema.safeParse(raw)
  if (!parsed.success) {
    throw createError({
      statusCode: 400,
      statusMessage: parsed.error.issues[0]?.message ?? 'Données invalides.',
    })
  }

  const db = await readyDb()
  try {
    const updated = await updateAdminContest(db, slug, parsed.data)
    if (!updated) throw createError({ statusCode: 404, statusMessage: 'Jeu introuvable.' })
    return updated
  }
  catch (error) {
    asHttpError(error)
  }
})
