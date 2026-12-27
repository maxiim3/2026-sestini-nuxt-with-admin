import { loadSettings } from '../../services/catalog'

export default defineMcpTool({
  name: 'get_settings',
  description: 'Réglages du site, valeurs par défaut comprises : marque (site.brand), contact (site.contact, dont company : la société affichée en bas du site), fonctionnalités (site.features : desserts, reviews, featuredOnHome), accroche (site.pitch). phoneE164 est calculé depuis site.contact.phone : il ne se modifie pas.',
  inputSchema: {},
  annotations: { readOnlyHint: true },
  handler: async () => mcpCall('get_settings', {}, 'read', async ({ db }) => loadSettings(db)),
})
