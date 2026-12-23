import { z } from 'zod'
import { undoOperations } from '../../services/operations'

export default defineMcpTool({
  name: 'undo_change',
  description: 'Annule un changement publié en entier : modifications remises à l\'état d\'avant, créations archivées. changesetId se lit dans recentChanges (site_overview) ou get_history. Refusé si une des fiches a été modifiée depuis. L\'annulation est elle-même un changement, donc annulable.',
  inputSchema: strictInput({
    changesetId: z.string(),
    publish: z.boolean().default(false).describe(publishFlag.describe),
  }),
  handler: async input => mcpCall('undo_change', input, 'write', async (ctx) => {
    const { title } = await undoOperations(ctx.db, input.changesetId)
    return mcpWrite(ctx, title, async tx => (await undoOperations(tx, input.changesetId)).operations, input.publish)
  }),
})
