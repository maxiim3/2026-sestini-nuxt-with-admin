import { z } from 'zod'
import { loadChangesets } from '../../../services/changesets'

const query = z.object({ status: z.enum(['draft', 'published', 'discarded']).default('draft') })

/** Changements d'un onglet ; chaque brouillon se relit ensuite par `review` */
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const { status } = await getValidatedQuery(event, query.parse)
  return loadChangesets(await readyDb(), status)
})
