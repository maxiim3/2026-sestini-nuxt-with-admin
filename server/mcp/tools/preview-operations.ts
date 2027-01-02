import { z } from 'zod'
import { operationSchema } from '../../../shared/schemas'
import { toText } from '../../services/changes'
import { previewChangeset, previewOperations } from '../../services/operations'
import { mcpActor } from '../../utils/mcp-auth'
import { defineTool, strictInput } from '../../utils/mcp-tools'

export default defineTool({
  name: 'preview_operations',
  description: 'Répète des opérations (même format que apply_operations) ou un brouillon existant, puis annule tout : renvoie l\'avant/après lisible de chaque fiche et needsConfirmation, sans rien écrire. Pour un brouillon, stale explique s\'il est périmé (contenu modifié depuis sa création). À montrer à l\'utilisateur avant de publier.',
  inputSchema: strictInput({
    operations: z.array(operationSchema).min(1).max(100).optional(),
    changesetId: z.string().optional().describe('Brouillon à relire, à la place de operations'),
  }),
  annotations: { readOnlyHint: true },
  handler: async (input, ctx) => {
    if (Boolean(input.operations) === Boolean(input.changesetId)) throw new Error('Indiquez soit operations, soit changesetId')
    const actor = mcpActor(ctx.auth)
    const { changes, ...result } = input.changesetId
      ? await previewChangeset(ctx.db, input.changesetId, actor)
      : await previewOperations(ctx.db, input.operations!, actor)
    return { ...result, changes: toText(changes) }
  },
})
