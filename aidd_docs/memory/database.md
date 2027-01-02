# Database

## Store

- SQLite / libSQL via Drizzle ORM (`drizzle-orm`) and `@libsql/client`, configured in `drizzle.config.ts` and instantiated in `server/utils/db.ts`.
- Schema lives in `server/database/schema.ts`; SQL migrations live in `server/database/migrations/` and are bundled as Nitro `serverAssets`.
- Production connects to Turso (`NUXT_DB_URL`, `NUXT_DB_AUTH_TOKEN`); local dev uses `.data/mich.db` (falling back to `.data/sestini.db` if only the legacy file exists), and unconfigured Vercel falls back to an ephemeral `/tmp/mich.db`.

## Model

- Layered schedule: `locations`, `seasons`, `schedule_slots`, and `schedule_exceptions` resolved by pure logic in `shared/domain/schedule.ts`.
- Catalog & editorial: `ingredients`, `pizzas`, `pizza_ingredients`, `menus`, `menu_items`, `featured_pizzas`, `supplements`, `drinks`, `desserts`, `modal_messages`, `media`, and `settings`.
- Newsletter & contest: `newsletter_subscribers`, `contests`, and `contest_entries`.
- Governance & auth: `users`, `magic_links`, `api_tokens`, `revisions`, `changesets`, and `audit_log`.

## Conventions

- Generate migrations with `pnpm db:generate` after editing `server/database/schema.ts`; `server/database/migrate.ts` applies pending migrations automatically on boot via `server/plugins/database.ts`.
- Empty databases seed automatically via `server/database/seed.ts`; populated production databases are never auto-reseeded.
- A content change in the seed therefore never reaches production: also create the matching draft through `/mcp` or `/atelier`.
- Archive records instead of hard-deleting them, and record a before/after snapshot in `revisions` for every mutation.
