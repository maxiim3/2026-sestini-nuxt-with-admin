import { getPublicContestBySlug } from '../../../services/contests'

export default defineEventHandler(async (event) => {
  assertContestEnabled()
  const slug = getRouterParam(event, 'slug')
  if (!slug) throw createError({ statusCode: 400, statusMessage: 'Jeu introuvable' })
  const db = await readyDb()
  const contest = await getPublicContestBySlug(db, slug)
  if (!contest) throw createError({ statusCode: 404, statusMessage: 'Ce jeu n’existe pas ou n’est pas disponible.' })
  return contest
})
