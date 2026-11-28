import { getActiveContest } from '../../../services/contests'

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const db = await readyDb()
  const contest = await getActiveContest(db)
  return { contest }
})
