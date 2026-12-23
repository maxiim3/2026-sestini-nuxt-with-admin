import { z } from 'zod'
import { reviewDraft } from '../../../services/changesets'

const query = z.object({ id: z.string() })

/** Relecture d'un brouillon : avant/après de chaque fiche, raison d'une validation, blocage éventuel */
export default defineEventHandler(async (event) => {
  const { actor } = await requireAdmin(event)
  const { id } = await getValidatedQuery(event, query.parse)
  return reviewDraft(await readyDb(), id, actor)
})
