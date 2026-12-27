import { desc } from 'drizzle-orm'
import { modalWindow } from '../../../shared/domain/modal'
import * as s from '../../database/schema'

const WINDOW_LABELS = { scheduled: 'programmé', active: 'actif', expired: 'expiré' }

export default defineMcpTool({
  name: 'list_modal_messages',
  description: 'Messages du bandeau affiché sous l\'en-tête du site (programmés, actifs, expirés, archivés). Le message affiché est le plus prioritaire parmi ceux actifs dans leur fenêtre de dates.',
  inputSchema: {},
  annotations: { readOnlyHint: true },
  handler: async () => mcpCall('list_modal_messages', {}, 'read', async ({ db }) => {
    const now = new Date().toISOString()
    const rows = await db.select().from(s.modalMessages).orderBy(desc(s.modalMessages.updatedAt))
    return rows.map(m => ({
      ...m,
      state: m.archivedAt ? 'archivé' : !m.enabled ? 'désactivé' : WINDOW_LABELS[modalWindow(m, now)],
    }))
  }),
})
