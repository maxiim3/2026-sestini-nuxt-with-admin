import { z } from 'zod'
import { operationSchema } from '../../../shared/schemas'
import { toText } from '../../services/changes'
import { previewChangeset, previewOperations } from '../../services/operations'

export default defineMcpTool({
  name: 'preview_operations',
  description: 'Répète des opérations (même format que apply_operations) ou un brouillon existant, puis annule tout : renvoie l\'avant/après lisible de chaque fiche, sans rien écrire. Pour un brouillon, stale explique s\'il est périmé (contenu modifié depuis sa création). À montrer à l\'utilisateur avant de publier.',
  inputSchema: strictInput({
    operations: z.array(operationSchema).min(1).max(100).optional(),
    changesetId: z.string().optional().describe('Brouillon à relire, à la place de operations'),
  }),
  annotations: { readOnlyHint: true },
  handler: async input => mcpCall('preview_operations', input, 'read', async (ctx) => {
    if (Boolean(input.operations) === Boolean(input.changesetId)) throw new Error('Indiquez soit operations, soit changesetId')
    const actor = mcpActor(ctx.auth)
    const { changes, ...result } = input.changesetId
      ? await previewChangeset(ctx.db, input.changesetId, actor)
      : await previewOperations(ctx.db, input.operations!, actor)
    return { ...result, changes: toText(changes) }
  }),
})
