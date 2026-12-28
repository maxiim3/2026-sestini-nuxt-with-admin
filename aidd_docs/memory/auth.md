# Auth

## Authentication

- Admin users authenticate via passwordless magic links (`/api/auth/magic-link` and `/api/auth/verify`) against an allowlisted `users` table, backed by `nuxt-auth-utils` sealed cookie sessions.
- Magic links respond identically for unknown emails, expire after 15 minutes, are single-use, and rate-limit to 3 requests per window (`server/services/magic-link.ts`).
- MCP callers authenticate with personal Bearer tokens (`Authorization: Bearer mich_…`, older `sestini_…` tokens still accepted) validated in `server/middleware/mcp-auth.ts` and `server/utils/mcp-auth.ts`.

## Authorization

- Admin routes require a valid session via `app/middleware/admin.ts` (client) and `requireAdmin` in `server/utils/admin.ts` (server).
- Roles are `owner` and `editor`; `requireOwner` restricts user management and owner-only actions.
- Only an owner publishes a settings change: `server/services/operations.ts` checks the actor's role; editors may propose it as a draft.
- MCP tokens carry granular scopes (`read`, `write`, `publish`) enforced per tool; writes default to drafts unless `publish` is granted and requested. Only owners create `publish` tokens, and sensitive changes always need a human (`server/services/approval.ts`).

## Sessions

- Admin sessions live in encrypted cookies managed by `nuxt-auth-utils` (`NUXT_SESSION_PASSWORD`, required in production).
- Sessions last 30 days from login (`runtimeConfig.session.maxAge` in `nuxt.config.ts`), without sliding renewal; after that the user requests a new magic link. `server/api/auth/verify.get.ts` resets the start date, which an earlier anonymous cookie would otherwise set.
- Magic-link tokens and MCP personal tokens are stored as SHA-256 hashes in `magic_links` and `api_tokens` (`server/database/schema.ts`); MCP tokens support revocation and expiration.
