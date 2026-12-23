import { loadChangesets, loadLastChange } from '../../services/changesets'
import { loadTonightControl } from '../../services/tonight'

/** Accueil de l'atelier : ce qui attend une décision, le dernier changement, ce soir */
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const db = await readyDb()
  const [drafts, lastChange, tonight] = await Promise.all([loadChangesets(db, 'draft'), loadLastChange(db), loadTonightControl(db)])
  return { demoDatabase: isDemoDatabase(), drafts, lastChange, tonight }
})
