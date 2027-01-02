# Database

## Store

- SQLite / libSQL via Drizzle ORM (`drizzle-orm`) and `@libsql/client`, configured in `drizzle.config.ts` and instantiated in `server/utils/db.ts`.
- Schema lives in `server/database/schema.ts`; SQL migrations live in `server/database/migrations/` and are bundled via `import.meta.glob` in `server/utils/db-ready.ts`.
- Production connects to Turso (`DB_URL`, `DB_AUTH_TOKEN`, with `NUXT_*` aliases); local dev uses `.data/mich.db` (falling back to `.data/sestini.db` if only the legacy file exists), and unconfigured Vercel falls back to an ephemeral `/tmp/mich.db`.

## Model

- Layered schedule: `locations`, `seasons`, `schedule_slots`, and `schedule_exceptions` resolved by `shared/domain/schedule.ts`.
- Catalog & editorial: `ingredients`, `pizzas`, `pizza_ingredients`, `menus`, `menu_items`, `featured_pizzas`, `supplements`, `drinks`, `desserts`, `modal_messages`, `media`, and `settings`.
- Newsletter & dormant contest: `newsletter_subscribers`, `contests`, and `contest_entries`.
- Governance & history: `changesets`, `revisions`, and `audit_log` (no foreign keys to auth tables; `ActorType = 'mcp' | 'system' | 'user' | 'token'`).
- Auth tables `users`, `magic_links`, and `api_tokens` were dropped in `0004_drop_auth_tables.sql`.

## Conventions

- Generate migrations with `pnpm db:generate` after editing `server/database/schema.ts`; `readyDb()` applies pending migrations automatically on first DB access.
- Empty databases seed automatically via `server/database/seed.ts` (without inserting any `users` row); populated production databases are never auto-reseeded.
- Archive records instead of hard-deleting them, and record a before/after snapshot in `revisions` for every mutation.
