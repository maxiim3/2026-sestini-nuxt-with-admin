export const NOINDEX_ROBOTS_HEADER = 'noindex, nofollow'

export const LLMS_TXT_DISABLED = `# Site en cours de préparation

L'indexation de ce site est temporairement désactivée.
`

export interface RobotsGroupConfig {
  userAgent: string | string[]
  allow?: string[]
  disallow: string[]
}

const LIVE_DISALLOW = ['/atelier', '/api', '/mcp', '/print', '/confirmer', '/gain']

const LIVE_AI_BOTS = [
  'OAI-SearchBot',
  'ChatGPT-User',
  'GPTBot',
  'ClaudeBot',
  'Claude-SearchBot',
  'PerplexityBot',
  'Google-Extended',
  'Applebot-Extended',
]

/** Indique si le site est ouvert à l'indexation (`MICH_SITE_LIVE === 'true'`, défaut `false`). */
export function isSiteLive(env?: Record<string, string | undefined>): boolean {
  return env?.MICH_SITE_LIVE === 'true'
}

export interface SiteIndexationConfig {
  indexable: boolean
  robotsHeader: string | undefined
  robotsGroups: RobotsGroupConfig[]
  sitemapEnabled: boolean
}

/** Configuration globale d'indexation dérivée de `MICH_SITE_LIVE`. */
export function resolveSiteIndexation(env?: Record<string, string | undefined>): SiteIndexationConfig {
  const indexable = isSiteLive(env)
  if (!indexable) {
    return {
      indexable: false,
      robotsHeader: NOINDEX_ROBOTS_HEADER,
      robotsGroups: [
        {
          userAgent: '*',
          disallow: ['/'],
        },
      ],
      sitemapEnabled: false,
    }
  }

  return {
    indexable: true,
    robotsHeader: undefined,
    robotsGroups: [
      {
        userAgent: '*',
        allow: ['/'],
        disallow: LIVE_DISALLOW,
      },
      {
        userAgent: LIVE_AI_BOTS,
        allow: ['/'],
        disallow: LIVE_DISALLOW,
      },
    ],
    sitemapEnabled: true,
  }
}
