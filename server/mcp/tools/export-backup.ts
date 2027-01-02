import { exportBackup } from '../../services/backup'
import { defineNoArgTool } from '../../utils/mcp-tools'

export default defineNoArgTool({
  name: 'export_backup',
  description: 'Sauvegarde complète du contenu du site au format JSON : réglages, lieux, saisons et créneaux, exceptions, ingrédients, pizzas (ingrédients avant/après cuisson par slug), cartes, pizzas du moment, suppléments, boissons, desserts, messages du bandeau, archives comprises. Prix en centimes. Lecture seule ; ni journal ni secrets.',
  annotations: { readOnlyHint: true },
  handler: async ({ db }) => exportBackup(db),
})
