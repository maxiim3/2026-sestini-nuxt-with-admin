import { z } from 'zod'
import { setTonight } from '../../services/tonight'

const body = z.object({ action: z.enum(['close', 'reopen']), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) })

/** Ferme ou rouvre ce soir, en un geste */
export default defineEventHandler(async (event) => {
  const { actor } = await requireAdmin(event)
  const { action, date } = await readValidatedBody(event, body.parse)
  try {
    return await setTonight(await readyDb(), action, date, actor)
  }
  catch (error) {
    asHttpError(error)
  }
})
