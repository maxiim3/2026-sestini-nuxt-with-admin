import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { executeMcpTool, type McpToolDefinition, type ToolContext, type ToolResult } from '../utils/mcp-tools'
import addScheduleException from './tools/add-schedule-exception'
import analytics from './tools/analytics'
import applyOperations from './tools/apply-operations'
import drafts from './tools/drafts'
import exportBackup from './tools/export-backup'
import getMenu from './tools/get-menu'
import getSchedule from './tools/get-schedule'
import getSettings from './tools/get-settings'
import history from './tools/history'
import listMedia from './tools/list-media'
import listMessages from './tools/list-messages'
import previewOperations from './tools/preview-operations'
import printDocument from './tools/print-document'
import scheduleModalMessage from './tools/schedule-modal-message'
import searchCatalog from './tools/search-catalog'
import setPizzaDuMoment from './tools/set-pizza-du-moment'
import siteOverview from './tools/site-overview'
import undoChange from './tools/undo-change'
import upsertPizza from './tools/upsert-pizza'

export const MCP_INSTRUCTIONS = [
  'Vous pilotez le contenu du site Mich Pizza (camion pizza au feu de bois près de Montpellier) : carte, ingrédients, allergènes, horaires, fermetures, messages du bandeau, réglages et documents imprimables.',
  'Appelez site_overview en premier pour connaître ce qui est en ligne, les brouillons en attente et les derniers changements publiés.',
  'Flux d\'écriture en deux étapes pour tout changement sensible (contact, mentions légales, marque, allergène retiré, archivage/suppression, changement de carte active, pizza retirée de la carte, jour retiré de la semaine, ou plus de 5 fiches) :',
  '1) proposez le brouillon (publish: false, ou même publish: true qui s\'arrête en brouillon avec needsConfirmation) ;',
  '2) relisez-le avec preview_operations({ changesetId }) et montrez l\'avant/après au propriétaire ;',
  '3) publiez uniquement après accord explicite via decide_draft({ changesetId, action: "publish", confirmSensitive: true }) (ou pnpm mich drafts publish <id> --confirm).',
  'Les changements courants (prix, nouvelle pizza, pizza du moment, fermeture, horaires, accroche, message du bandeau) peuvent être publiés directement avec publish: true si demandé.',
  'Ne retirez jamais un allergène sans demande explicite. Ne découpez jamais une demande pour contourner la limite de sensibilité.',
].join(' ')

export const MCP_TOOLS: readonly McpToolDefinition[] = [
  siteOverview,
  getMenu,
  searchCatalog,
  getSchedule,
  listMessages,
  history,
  getSettings,
  listMedia,
  exportBackup,
  analytics,
  printDocument,
  setPizzaDuMoment,
  upsertPizza,
  addScheduleException,
  scheduleModalMessage,
  applyOperations,
  previewOperations,
  undoChange,
  drafts,
]

export function createMichMcpServer(ctx: ToolContext): McpServer {
  const server = new McpServer(
    { name: 'mich-pizza', version: '0.4.0' },
    { instructions: MCP_INSTRUCTIONS },
  )

  for (const tool of MCP_TOOLS) {
    // Chaque outil déclare son propre schéma Zod (strictObject ou {}); on enregistre via une signature générique.
    const register = server.registerTool.bind(server) as unknown as (
      name: string,
      config: { description: string, inputSchema?: unknown, annotations?: { readOnlyHint?: boolean } },
      cb: (args: unknown) => Promise<ToolResult>,
    ) => unknown
    register(
      tool.name,
      {
        description: tool.description,
        inputSchema: tool.inputSchema,
        annotations: tool.annotations,
      },
      args => executeMcpTool(tool, args, ctx),
    )
  }

  return server
}
