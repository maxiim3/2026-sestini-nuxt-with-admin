import { desc, eq } from 'drizzle-orm'
import { z } from 'zod'
import * as s from '../../database/schema'
import { loadRevisions } from '../../services/admin'
import { defineTool, strictInput } from '../../utils/mcp-tools'

export default defineTool({
  name: 'get_history',
  description: 'Historique des modifications (révisions avec état avant/après, auteur) et brouillons. Les filtres se cumulent. Pour annuler un changement entier, préférez undo_change. Une révision peut être restaurée avec apply_operations { op: "restoreRevision", revisionId }.',
  inputSchema: strictInput({
    entity: z.string().optional().describe('pizza, ingredient, menu, menuItems, featured, drink, supplement, location, season, scheduleSlots, scheduleException, modalMessage, setting…'),
    entityId: z.string().optional().describe('Id de la fiche (ou clé du réglage). Seul, il renvoie aussi les révisions liées : ingrédients d\'une pizza, composition d\'une carte…'),
    changesetId: z.string().optional().describe('Toutes les révisions d\'un même changement (voir recentChanges dans site_overview)'),
    limit: z.number().int().min(1).max(200).default(30),
    drafts: z.enum(['draft', 'published', 'discarded']).optional().describe('Lister les brouillons de ce statut plutôt que les révisions'),
  }),
  annotations: { readOnlyHint: true },
  handler: async (input, { db }) => {
    if (input.drafts) return db.select().from(s.changesets).where(eq(s.changesets.status, input.drafts)).orderBy(desc(s.changesets.createdAt)).limit(input.limit)
    return loadRevisions(db, input)
  },
})
