import { z } from 'zod'
import { toText } from '../../services/changes'
import { discardChangeset, publishChangeset } from '../../services/operations'
import { mcpActor } from '../../utils/mcp-auth'
import { defineTool, strictInput } from '../../utils/mcp-tools'

export default defineTool({
  name: 'decide_draft',
  description: 'Publie ou rejette un brouillon (changeset). Pour un changement sensible (contact, mentions légales, marque, allergène retiré, archivage, changement de carte, pizza retirée, jour retiré, plus de 5 fiches), la publication exige confirmSensitive: true après relecture via preview_operations.',
  inputSchema: strictInput({
    changesetId: z.string(),
    action: z.enum(['publish', 'discard']),
    confirmSensitive: z.boolean().optional().describe('true = confirme explicitement la publication d\'un brouillon sensible après relecture via preview_operations.'),
  }),
  handler: async (input, ctx) => {
    const actor = mcpActor(ctx.auth)
    if (input.action === 'discard') return discardChangeset(ctx.db, input.changesetId, actor)
    const { changes, ...result } = await publishChangeset(ctx.db, input.changesetId, actor, {
      confirmSensitive: input.confirmSensitive,
    })
    return { ...result, changes: toText(changes ?? []) }
  },
})
