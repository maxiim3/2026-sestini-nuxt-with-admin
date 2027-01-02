# Architecture

## Stack

- TypeScript full-stack app on Nuxt, Vue, and Nitro, chosen for hybrid SSR/ISR public pages alongside a client-only admin SPA.
- Libraries: Tailwind CSS and Nuxt UI for styling, Zod for validation, Drizzle ORM with libSQL for persistence, `@nuxtjs/i18n`, `@vite-pwa/nuxt`, and `@nuxtjs/mcp-toolkit`.

## Config

- Runtime keys live in `nuxt.config.ts` (`runtimeConfig`) and `.env.example`, mapped automatically from `NUXT_*` environment variables.
- Add new secrets to `runtimeConfig` (server-only) and document them in `.env.example`; every external adapter degrades gracefully when unset.

## Decisions

- Port/adapter fallbacks let the app run zero-config locally: SQLite file vs Turso, console outbox vs Resend, local disk vs Vercel Blob, flagged demo data vs PostHog, no reviews vs Google Places.
- `shared/domain/settings.ts` owns every site setting: defaults, types, tolerant read, strict write (`docs/adr/0002-reglages-types.md`). `DEFAULT_BRAND` in `shared/domain/brand.ts` feeds it and the build config; legal fields have no nominative default.
- Services send e-mails through the injected `Mailer` (`server/utils/mailer.ts`: Resend or in-memory outbox) and return neither tokens nor winners (`docs/adr/0003-seam-mailer.md`). Public links use `publicMailContext`; the magic link keeps the request origin on purpose.
- External reads (`server/services/reviews.ts`, `analytics.ts`) take an injected reader and clock, set a timeout, and never throw: visitors get the previous reviews or none, the atelier gets demo data. Log only the `status` of a Google Places refusal, never the error: its URL holds the key.
- The seasonal contest feature is archived behind `runtimeConfig.public.features.contest` rather than deleted (`app/middleware/contest.global.ts`).
- `IntroRebrand.client.vue` renders strictly client-side to protect hero LCP and avoid indexing transition copy.

## Constraints

- Flipping `MICH_SITE_LIVE` or `NUXT_SITE_URL` requires a full rebuild because `nuxt.config.ts`, `routeRules`, robots, sitemap, and `i18n.baseUrl` resolve at build time.
- Public pages use SSR with ISR on Vercel; `/atelier` runs as a no-store SPA (`ssr: false`).
- Fonts are self-hosted via Fontsource with all external font providers disabled in `nuxt.config.ts`.

## Placement

- `shared/domain/` holds pure, framework-free business logic (schedule resolution, Paris clock, settings, brand, indexation, intro, legal, money, print).
- `server/services/` owns database reads, transactional writes (`server/services/operations.ts`), backups, analytics, reviews, and SEO payloads.
- `/llms.txt` et `/en|es|it/llms.txt` : `llmsTxt()` (`server/services/seo.ts`) assemble les textes de `llms-text.ts` ; une phrase changée se change dans les quatre langues. Le serveur lit `i18n/locales/` par `SITE_MESSAGES` (`seo-text.ts`).
- `server/utils/` holds infrastructure adapters (`db.ts`, `mailer.ts`, `public-form.ts`, `storage.ts`, `crypto.ts`, `admin.ts`, `mcp-auth.ts`).

## Dependencies

- `shared/` imports only standard TypeScript and Zod; never imports from `app/` or `server/`.
- `server/api/` and `server/mcp/tools/` both delegate mutations to `server/services/operations.ts`.
- `app/` talks to the backend exclusively through `/api/*` endpoints.

## Gotchas

- Renamed in `#93`: storage keys (`mich:*`), default local DB (`.data/mich.db`, falling back to `.data/sestini.db` if only the legacy file exists), `BACKUP_FORMAT` (`mich-pizza-backup`, still accepting legacy `sestini-sauvegarde` on restore), `package.json` name (`mich-pizza-2027-astro`), and skill `.claude/skills/mich-pizza`. Existing `sestini_*` MCP tokens remain accepted.
- Production does not run `server/database/seed.ts` automatically on populated databases; data transitions happen through `/atelier`.
- Horloge de Paris : l'heure sautée en mars est décalée d'une heure (02:30 → 03:30) ; l'heure doublée en octobre désigne la seconde (heure d'hiver), car un champ `datetime-local` ne distingue pas les deux.

## Flow

```mermaid
flowchart LR
  Public["Public site (SSR/ISR)"] --> Api["Nitro API & MCP"]
  Atelier["Atelier SPA (/atelier)"] --> Api
  McpClient["AI Agent"] --> Api
  Api --> Ops["Operations service"]
  Ops --> Db["Drizzle / libSQL"]
```
