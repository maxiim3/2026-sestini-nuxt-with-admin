import { resolveMailFrom, resolveSiteUrl } from '../../shared/domain/brand'
import { isContestFeatureEnabled } from '../../shared/domain/contest'
import { isSiteLive } from '../../shared/domain/indexation'

export interface AppEnv {
  siteUrl: string
  siteLive: boolean
  db: {
    url: string
    authToken: string
  }
  resend: {
    apiKey: string
    from: string
  }
  blob: {
    token: string
  }
  posthog: {
    key: string
    host: string
    personalApiKey: string
    projectId: string
  }
  googlePlaces: {
    apiKey: string
    placeId: string
  }
  features: {
    contest: boolean
  }
  mcpToken: string
  vercel: boolean
  vercelEnv: string
  nodeEnv: string
}

function first(...values: (string | undefined)[]): string {
  for (const value of values) {
    const trimmed = value?.trim()
    if (trimmed) return trimmed
  }
  return ''
}

/** Configuration d'exécution typée, lue depuis `process.env` avec alias de transition `NUXT_*`. */
export function readEnv(source: Record<string, string | undefined> = process.env): AppEnv {
  return {
    siteUrl: resolveSiteUrl(source),
    siteLive: isSiteLive(source),
    db: {
      url: first(source.DB_URL, source.NUXT_DB_URL),
      authToken: first(source.DB_AUTH_TOKEN, source.NUXT_DB_AUTH_TOKEN),
    },
    resend: {
      apiKey: first(source.RESEND_API_KEY, source.NUXT_RESEND_API_KEY),
      from: resolveMailFrom(source),
    },
    blob: {
      token: first(source.BLOB_READ_WRITE_TOKEN, source.NUXT_BLOB_TOKEN),
    },
    posthog: {
      key: first(source.POSTHOG_KEY, source.NUXT_PUBLIC_POSTHOG_KEY),
      host: first(source.POSTHOG_HOST, source.NUXT_POSTHOG_HOST, source.NUXT_PUBLIC_POSTHOG_HOST) || 'https://eu.posthog.com',
      personalApiKey: first(source.POSTHOG_PERSONAL_API_KEY, source.NUXT_POSTHOG_PERSONAL_API_KEY),
      projectId: first(source.POSTHOG_PROJECT_ID, source.NUXT_POSTHOG_PROJECT_ID),
    },
    googlePlaces: {
      apiKey: first(source.GOOGLE_PLACES_API_KEY, source.NUXT_GOOGLE_PLACES_API_KEY),
      placeId: first(source.GOOGLE_PLACES_PLACE_ID, source.NUXT_GOOGLE_PLACES_PLACE_ID),
    },
    features: {
      contest: isContestFeatureEnabled(source.FEATURES_CONTEST ?? source.NUXT_PUBLIC_FEATURES_CONTEST),
    },
    mcpToken: first(source.MICH_MCP_TOKEN),
    vercel: Boolean(source.VERCEL),
    vercelEnv: first(source.VERCEL_ENV),
    nodeEnv: first(source.NODE_ENV),
  }
}
