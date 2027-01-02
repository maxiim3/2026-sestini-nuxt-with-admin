# Testing

## Layers

| Change | Test |
| --- | --- |
| Pure domain, schemas, operations, approval, migration, SEO, backup, print, Bearer auth | Vitest unit tests in `test/unit/`, run with `pnpm test` |
| Public Astro pages, islands, closure, modal, a11y, print, 404 admin routes, `pnpm mich` CLI/MCP E2E | Playwright E2E tests in `test/e2e/` (`astro-public.spec.ts`, `cli.spec.ts`), run with `pnpm build && pnpm test:e2e` |
| Transfer size budgets | `pnpm test:budgets` (`scripts/check-astro-budgets.mjs`) |

## Conventions

- Unit tests run in Node (`vitest.config.ts`) against real domain functions and in-memory libSQL databases.
- `test/unit/migration-drop-auth.test.ts` applies `0000`–`0003`, seeds auth + domain rows with `PRAGMA foreign_keys = ON`, applies `0004_drop_auth_tables`, and verifies auth tables are gone while domain/history rows survive.
- `test/unit/helpers/mcp.ts` invokes the real MCP tool definitions via `executeMcpTool` with an explicit `ToolContext` (zero Nitro/H3 global stubs).
- `test/e2e/cli.spec.ts` boots the built Astro server (`dist/server/entry.mjs`) with a test `MICH_MCP_TOKEN`, runs `pnpm mich` end-to-end (including exit code `3` and `--confirm`), verifies zero secret leakage, and asserts `/atelier` and `/api/admin/*` return `404` (`no-store`) and `/mcp` + `/api/agent/media` return `401` on every method without a valid token.
- `playwright.config.ts` wipes `.data/e2e` before each run and boots against a fresh `file:.data/e2e/mich.db` seeded automatically.
