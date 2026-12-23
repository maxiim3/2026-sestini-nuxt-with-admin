import { z } from 'zod'
import { loadChangesets } from '../../../services/changesets'

const query = z.object({ status: z.enum(['draft', 'published', 'discarded']).default('draft') })

/** Changements prêts à relire : avant/après de chaque fiche, raison d'une validation, blocage éventuel */
export default defineEventHandler(async (event) => {
  const { actor } = await requireAdmin(event)
  const { status } = await getValidatedQuery(event, query.parse)
  return loadChangesets(await readyDb(), status, actor)
})
