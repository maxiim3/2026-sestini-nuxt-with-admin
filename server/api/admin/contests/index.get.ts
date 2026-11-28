import { listAdminContests } from '../../../services/contests'

export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const db = await readyDb()
  return listAdminContests(db)
})
