import { exportContestCsv } from '../../../../services/contests'

export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const slug = getRouterParam(event, 'slug')
  if (!slug) throw createError({ statusCode: 400, statusMessage: 'Jeu introuvable.' })

  const db = await readyDb()
  const csv = await exportContestCsv(db, slug)
  if (csv === null) throw createError({ statusCode: 404, statusMessage: 'Jeu introuvable.' })

  const safeSlug = slug.replace(/[^a-z0-9_-]/gi, '')
  setResponseHeader(event, 'Content-Type', 'text/csv; charset=utf-8')
  setResponseHeader(event, 'Content-Disposition', `attachment; filename="sestini-jeu-${safeSlug || 'export'}.csv"`)
  return csv
})
