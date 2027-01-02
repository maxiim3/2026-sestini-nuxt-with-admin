# API

## Surface

- Astro endpoints under `src/pages/`:
  - `src/pages/mcp.ts`: stateless Streamable HTTP MCP server (`@modelcontextprotocol/sdk`, `WebStandardStreamableHTTPServerTransport`, `enableJsonResponse: true`) registering all 19 tools in `server/mcp/tools/`.
  - `src/pages/api/agent/media.ts`: Bearer-authenticated `POST` multipart upload (magic-byte JPEG/PNG/WebP/AVIF, 8 MB limit, Vercel Blob or local disk, audited in `audit_log`).
  - `src/pages/api/public/*`: site snapshot, widget, reviews, SEO, newsletter subscribe/unsubscribe, dormant contest endpoints.
  - `src/pages/api/print/[modele].ts`: read-only print data.
  - Public routes: `/robots.txt`, `/sitemap.xml`, `/llms.txt`, `/[locale]/llms.txt`, `/appeler`, `/media/[...path]`.

## Conventions

- Validate inputs with Zod schemas (`shared/schemas.ts`); unknown fields are errors on MCP tools (`strictInput`).
- Route all catalog, schedule, message, and settings writes through `server/services/operations.ts` (transactions, revisions, stale-draft detection, two-step confirmation).
- Enforce `Cache-Control: no-store` on `/mcp`, `/api/agent/**`, `/api/admin/**`, `/atelier/**`, `/print/**`, `/api/print/**`, and contest routes (`server/utils/site-guard.ts`).
- Keep public read contracts (`/api/public/site`, `/api/public/widget`, `/api/print/[modele]`) backwards-compatible.
- Keep all 19 MCP tool names aligned with `.claude/skills/mich-pizza/SKILL.md` and `docs/MCP.md`.
