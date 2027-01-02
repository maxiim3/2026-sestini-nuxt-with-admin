# Auth

## Authentication

- There is no web admin login, no `users` table, no `magic_links` table, and no `api_tokens` table (dropped in `server/database/migrations/0004_drop_auth_tables.sql`, see `docs/adr/0004-architecture-astro-et-mcp-bearer.md`).
- `/mcp` and `/api/agent/media` require `Authorization: Bearer <MICH_MCP_TOKEN>` on **all** HTTP methods, verified in constant time via SHA-256 digests and `crypto.timingSafeEqual` (`server/utils/mcp-auth.ts`).
- Missing/invalid token returns `401` with `WWW-Authenticate: Bearer realm="mich-pizza-mcp"` and `Cache-Control: no-store`. Unset `MICH_MCP_TOKEN` returns `503` without leaking any secret.
- Legacy `sestini_` / `mich_` prefixes are not treated specially; only an exact match against `MICH_MCP_TOKEN` succeeds.

## Authorization

- Single owner actor: `{ type: 'mcp', id: null, label: 'owner', role: 'owner' }`. Multi-scope token lookups (`read`, `write`, `publish`) are removed.
- Sensitive changes (`server/services/approval.ts`) still require mandatory two-step confirmation even for the owner token: initial writes stop as drafts (`needsConfirmation`, CLI exit code `3`), and `decide_draft` (`action: 'publish'`) refuses to publish without explicit `confirmSensitive: true` (`pnpm mich drafts publish <id> --confirm`).

## Legacy Surfaces

- `/atelier/**`, `/api/admin/**`, and `/api/auth/**` are removed and return `404` with `Cache-Control: no-store`.
