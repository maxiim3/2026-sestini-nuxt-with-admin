import { loadSettings } from '../../services/catalog'
import { defineNoArgTool } from '../../utils/mcp-tools'

export default defineNoArgTool({
  name: 'get_settings',
  description: 'Réglages du site, valeurs par défaut comprises : marque (site.brand), contact (site.contact, dont company : la société affichée en bas du site), fonctionnalités (site.features : desserts, reviews, featuredOnHome), accroche (site.pitch). phoneE164 est calculé depuis site.contact.phone : il ne se modifie pas.',
  annotations: { readOnlyHint: true },
  handler: async ({ db }) => loadSettings(db),
})
