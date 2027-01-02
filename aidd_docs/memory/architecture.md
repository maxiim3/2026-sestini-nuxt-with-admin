# Architecture

## Stack

- TypeScript full-stack app on **Astro 7** and **Svelte 5** islands (`output: 'server'`), using `@astrojs/node` locally and `@astrojs/vercel` when `VERCEL=1`.
- Libraries: Tailwind CSS v4 (`@tailwindcss/vite`), Zod v4 for validation, Drizzle ORM with `@libsql/client` for persistence, `@modelcontextprotocol/sdk` for `/mcp`, and Fontsource self-hosted fonts.
- Nuxt 4, Vue, `@nuxt/ui`, `nuxt-auth-utils`, and `/atelier` were completely removed (`docs/adr/0004-architecture-astro-et-mcp-bearer.md`).

## Config

- Runtime env vars live in `server/utils/env.ts` (`readEnv()`) and `.env.example` (with legacy `NUXT_*` transition aliases).
- Astro config lives in `astro.config.mjs` (keeps `build.inlineStylesheets: 'always'` and ISR exclusions for `/api/**`, `/mcp`, `/print/**`, `/atelier/**`, and contest paths).

## Decisions

- Port/adapter fallbacks let the app run zero-config locally: SQLite file vs Turso, console outbox vs Resend, local disk vs Vercel Blob, flagged demo data vs PostHog, no reviews vs Google Places.
- `shared/domain/settings.ts` owns every site setting: defaults, types, tolerant read, strict write (`docs/adr/0002-reglages-types.md`). `DEFAULT_BRAND` in `shared/domain/brand.ts` feeds it and `astro.config.mjs`; legal fields have no nominative default.
- Services send public e-mails through the injected `Mailer` (`server/utils/mailer.ts`: Resend or in-memory outbox) and return neither tokens nor winners (`docs/adr/0003-seam-mailer.md`, magic-link exception retired by ADR-0004).
- External reads (`server/services/reviews.ts`, `analytics.ts`) take an injected reader and clock, use `fetch()` with `AbortSignal.timeout`, and never throw. Log only the `status` of a Google Places refusal, never the error: its URL holds the key.
- The seasonal contest feature is archived behind `FEATURES_CONTEST` (`server/utils/site-guard.ts` + `src/middleware.ts`).

## Constraints

- Flipping `MICH_SITE_LIVE` or `SITE_URL` requires a rebuild where baked into `astro.config.mjs` (`site`).
- Fonts are self-hosted via Fontsource (`Inter Variable`, `Cinzel`, `Cinzel Decorative`, and `Fraunces Variable` on `/print/*` only).

## Placement

- `src/` holds Astro pages, layouts, UI components, print templates, Svelte 5 islands, `src/pages/mcp.ts`, `src/pages/api/**`, and `src/middleware.ts`.
- `shared/domain/` holds pure, framework-free business logic (schedule resolution, Paris clock, settings, brand, indexation, legal, money, print).
- `server/services/` owns database reads, transactional writes (`server/services/operations.ts`), approval rules (`server/services/approval.ts`), backups, analytics, reviews, and SEO payloads.
- `server/mcp/` registers all 19 MCP tools on `McpServer` (`server/mcp/server.ts`).
- `server/utils/` holds infrastructure adapters (`db.ts`, `db-ready.ts`, `env.ts`, `http.ts`, `llms.ts`, `mailer.ts`, `mcp-auth.ts`, `mcp-tools.ts`, `public-form.ts`, `site-guard.ts`, `storage.ts`, `xlsx.ts`).

## Gotchas

- `server/utils/db-ready.ts` bundles SQLite migrations via `import.meta.glob` (`?raw`, eager) and applies pending migrations (including `0004_drop_auth_tables`) on first DB use.
- Default local DB is `.data/mich.db` (falls back to `.data/sestini.db` if only the legacy file exists). Remote `libsql://` / `https://` URLs use `@libsql/client/web`.
- Horloge de Paris : l'heure sautée en mars est décalée d'une heure (02:30 → 03:30) ; l'heure doublée en octobre désigne la seconde (heure d'hiver).
