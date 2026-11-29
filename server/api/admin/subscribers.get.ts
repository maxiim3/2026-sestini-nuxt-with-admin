import { listSubscribers, subscribersToCsv } from '../../services/subscribers'

export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const db = await readyDb()
  const rows = await listSubscribers(db)
  const query = getQuery(event)

  if (query.format === 'csv') {
    setResponseHeader(event, 'Content-Type', 'text/csv; charset=utf-8')
    setResponseHeader(event, 'Content-Disposition', 'attachment; filename="sestini-abonnes.csv"')
    return subscribersToCsv(rows)
  }

  return rows
})
