import { removeUser } from '../../../services/users'

/** Retrait d'un utilisateur (propriétaire uniquement) : sessions et jetons coupés aussitôt */
export default defineEventHandler(async (event) => {
  await requireOwner(event)
  try {
    await removeUser(await readyDb(), getRouterParam(event, 'id')!)
    return { ok: true }
  }
  catch (error) {
    asHttpError(error)
  }
})
