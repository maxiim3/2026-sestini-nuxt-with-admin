# Codebase Map

Only what the folder names do not say.

- Every catalog, schedule, message, and settings write goes through `server/services/operations.ts` (transactions, revisions, stale-draft detection, `needsConfirmation` / `confirmSensitive`).
- `server/utils/db-ready.ts` bundles migrations via `import.meta.glob` and runs pending migrations + empty-DB seed on first database access.
- `server/utils/mcp-auth.ts` verifies `Authorization: Bearer <MICH_MCP_TOKEN>` in constant time (SHA-256 + `timingSafeEqual`).
- `server/mcp/server.ts` registers all 19 tools from `server/mcp/tools/` for `src/pages/mcp.ts`.
- `src/middleware.ts` delegates security headers, `MICH_SITE_LIVE` noindex guard, `no-store` headers, 301 legacy redirects, and `FEATURES_CONTEST` 404 guard to `server/utils/site-guard.ts`.
- `shared/domain/settings.ts` defines site settings without Zod (`docs/adr/0002-reglages-types.md`). `shared/schemas.ts` holds Zod operation schemas.
- `shared/domain/dates.ts` is the sole Europe/Paris clock.
- `server/utils/public-form.ts` holds per-IP rate limiting and honeypot parsing for public JSON forms.
- `server/utils/storage.ts` writes uploaded media to Vercel Blob (when configured) or local `.data/uploads` served by `src/pages/media/[...path].ts`.
- `server/services/backup.ts` (with `backup-sheets.ts` and `server/utils/xlsx.ts`) powers JSON/Excel backup export and import logic.
