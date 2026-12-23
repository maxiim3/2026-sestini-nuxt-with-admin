import { loadChangesets, loadLastChange } from '../../services/changesets'
import { loadTonightControl } from '../../services/tonight'

/** Accueil de l'atelier : ce qui attend une décision, le dernier changement, ce soir */
export default defineEventHandler(async (event) => {
  const { actor } = await requireAdmin(event)
  const db = await readyDb()
  return {
    demoDatabase: isDemoDatabase(),
    drafts: await loadChangesets(db, 'draft', actor),
    lastChange: await loadLastChange(db, actor),
    tonight: await loadTonightControl(db),
  }
})
