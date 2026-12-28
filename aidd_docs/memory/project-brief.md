# Project Brief

## Purpose

- Public site, admin workspace, and MCP server for **Mich Pizza** (formerly Sestini Pizza), a wood-fired pizza truck near Montpellier.
- Replaces hard-coded menus, schedules, and manual modal toggles with database-backed content, revision history, and AI-assisted updates.

## Users

- **Customers**: browse menu and tonight's truck location around Montpellier, then call or walk up to order.
- **Owners** (`owner`): manage content, users, MCP tokens, drafts, and settings in `/atelier`.
- **Editors** (`editor`): manage catalog, schedule, messages, and drafts in `/atelier`.
- **AI agents**: read state and propose drafts (or publish when scoped) via `/mcp`.

## Main journey

1. Customer opens the public site (`app/pages/index.vue`, `/la-carte`, `/nous-trouver`), checks tonight's status, and calls or visits.
2. Owner, editor, or AI updates pizzas, menus, schedule exceptions, or notices via `/atelier` or `/mcp`.
3. Mutations run through `server/services/operations.ts`, logging revisions and defaulting MCP writes to draft changesets.

## Domain language

| Term | Meaning |
| --- | --- |
| Atelier | Protected admin SPA at `/atelier` for managing site data, drafts, media, and print sheets |
| Changeset | Draft batch of operations awaiting human approval in `/atelier/brouillons` |
| Pizza du moment (PDM) | Featured seasonal pizza(s) highlighted on home, menu, banner, and print flyers |
| Saison | Named weekly schedule layer (`seasons` + `schedule_slots`) overridden by dated `schedule_exceptions` |
| Band / WelcomeModal | Scheduled announcement banner (`modal_messages`) shown by priority with per-message dismissal |

## Key features

| Feature | Entry |
| --- | --- |
| Multilingual public site & PWA (town pages, FAQ, savoir-faire and surroundings in French only) | `app/pages/index.vue`, `app/pages/la-carte.vue`, `app/pages/nous-trouver.vue` |
| Admin workspace (Atelier) | `app/pages/atelier/index.vue` |
| AI content management (MCP) | `server/mcp/tools/` via `/mcp` |
| Printable menus & flyers | `app/pages/print/[modele].vue` via `/api/print/[modele]` |
| JSON/XLSX backup & restore | `app/pages/atelier/sauvegarde.vue` and `server/services/backup.ts` |

## Business rules

- Phone or on-site ordering and payment only; no online ordering or online payment.
- Content lives in the database, never hard-coded in source files; records are archived instead of deleted.
- Public schedules display opening time only; closures from `schedule_exceptions` hide call and directions actions.
- Historical SEO slugs (`/la-carte`, `/nous-trouver`, `/pignan`, `/vic-la-gardiole`, `/villeneuve-les-maguelone`) stay intact.
- `MICH_SITE_LIVE` defaults to `false`, blocking indexing until explicit launch toggle and rebuild.

## Out of scope

- Online cart, checkout, delivery tracking, or payment processing.
- Hard-coded menus, schedules, or nominative legal fallbacks in application code.
