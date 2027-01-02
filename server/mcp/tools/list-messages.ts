import { desc } from 'drizzle-orm'
import { modalWindow } from '../../../shared/domain/modal'
import * as s from '../../database/schema'
import { defineNoArgTool } from '../../utils/mcp-tools'

const WINDOW_LABELS = { scheduled: 'programmé', active: 'actif', expired: 'expiré' }

export default defineNoArgTool({
  name: 'list_modal_messages',
  description: 'Messages du bandeau affiché sous l\'en-tête du site (programmés, actifs, expirés, archivés). Le message affiché est le plus prioritaire parmi ceux actifs dans leur fenêtre de dates.',
  annotations: { readOnlyHint: true },
  handler: async ({ db }) => {
    const now = new Date().toISOString()
    const rows = await db.select().from(s.modalMessages).orderBy(desc(s.modalMessages.updatedAt))
    return rows.map(m => ({
      ...m,
      state: m.archivedAt ? 'archivé' : !m.enabled ? 'désactivé' : WINDOW_LABELS[modalWindow(m, now)],
    }))
  },
})
