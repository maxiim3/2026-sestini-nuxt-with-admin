# API

## Surface

- Nitro HTTP JSON endpoints in `server/api/`: `public/*` (site, widget, reviews, SEO, newsletter, contests), `admin/*` (Atelier data, operations, changesets, revisions, media, tokens, users, backup), `agent/media` (photo upload with an MCP token), `auth/*`, `print/[modele]`, and `__sitemap__/urls`.
- Server routes in `server/routes/`: `/appeler`, `/llms.txt`, `/[locale]/llms.txt`, and `/media/[name]` (local media fallback).
- Streamable HTTP MCP server at `/mcp` configured in `nuxt.config.ts`, with tools in `server/mcp/tools/` and documentation in `docs/MCP.md`.

## Conventions

- Validate inputs with Zod schemas (`shared/schemas.ts`) and map domain errors via `asHttpError` (`server/utils/admin.ts`) into HTTP 400 responses.
- Route all catalog, schedule, message, and settings writes through `server/services/operations.ts` so every write runs in a transaction and logs a revision.
- MCP write tools create draft changesets by default; `publish: true` requires a token with `publish` scope.
- Set `Cache-Control: no-store` on `/api/admin/**`, `/api/agent/**`, `/mcp`, `/print/**`, and contest routes (`nuxt.config.ts`).

## Compatibility

- Keep public read contracts (`/api/public/site`, `/api/public/widget`, `/api/print/[modele]`) backwards-compatible with cached PWA clients and the Windows/Edge widget template.
- Keep MCP tool names and scope semantics aligned with `.claude/skills/sestini-atelier/SKILL.md` and `docs/MCP.md`.
