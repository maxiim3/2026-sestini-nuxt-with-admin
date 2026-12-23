import { z } from 'zod'
import { toText } from '../../services/changes'
import { discardChangeset, publishChangeset } from '../../services/operations'

export default defineMcpTool({
  name: 'decide_draft',
  description: 'Publie ou rejette un brouillon (changeset). Publier exige un jeton avec la portée « publish », et reste refusé pour un changement sensible (contact, mentions légales, marque, allergène retiré, archivage, changement de carte, modification en masse) : un humain le valide alors dans l\'atelier.',
  inputSchema: strictInput({
    changesetId: z.string(),
    action: z.enum(['publish', 'discard']),
  }),
  handler: async input => mcpCall('decide_draft', input, input.action === 'publish' ? 'publish' : 'write', async (ctx) => {
    const actor = mcpActor(ctx.auth)
    if (input.action === 'discard') return discardChangeset(ctx.db, input.changesetId, actor)
    const { changes, ...result } = await publishChangeset(ctx.db, input.changesetId, actor)
    return { ...result, changes: toText(changes ?? []) }
  }),
})
