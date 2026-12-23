import { undoChangeset } from '../../../../services/operations'

/** Annule un changement publié en entier */
export default defineEventHandler(async (event) => {
  const { actor } = await requireAdmin(event)
  try {
    return await undoChangeset(await readyDb(), getRouterParam(event, 'id')!, actor)
  }
  catch (error) {
    asHttpError(error)
  }
})
