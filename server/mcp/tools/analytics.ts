import { z } from 'zod'
import { analyticsSummary } from '../../services/analytics'
import { defineTool, strictInput } from '../../utils/mcp-tools'

export default defineTool({
  name: 'get_analytics',
  description: 'Audience du site sur N jours (PostHog) : visiteurs, pages vues, clics « Appeler », vues de la carte, pages les plus vues, détail par jour. Si source = "demo", les chiffres sont fictifs (PostHog non branché ou indisponible) : ne pas en tirer de conclusions.',
  inputSchema: strictInput({ days: z.number().int().min(1).max(90).default(7) }),
  annotations: { readOnlyHint: true },
  handler: async input => analyticsSummary(input.days),
})
