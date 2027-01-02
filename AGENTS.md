# AGENTS.md

Guide pour les agents (Claude Code, Codex…) qui travaillent sur ce dépôt.

## Le projet

Site de **Mich Pizza** (ex-Sestini Pizza, voir l'[ADR-0001](docs/adr/0001-migration-mich-pizza-et-garde-fous-lancement.md) et l'[ADR-0004](docs/adr/0004-architecture-astro-et-mcp-bearer.md)), camion pizza au feu de bois près de Montpellier.
Commande par téléphone ou directement au camion, retrait et paiement sur
place, ni commande ni paiement en ligne. Le cahier des charges complet est dans [`docs/CDC.md`](docs/CDC.md).

**Le contenu (carte, horaires, messages) ne se modifie pas dans le code.** Il
vit en base et se pilote exclusivement via le serveur MCP (`/mcp`, jeton Bearer `MICH_MCP_TOKEN`) ou la CLI `pnpm mich` (voir [`docs/MCP.md`](docs/MCP.md)). L'ancien `/atelier` Nuxt a été supprimé (ADR-0004). Ne réintroduis pas de données en dur ni de « code mort » pour garder un historique : l'historique est géré par les révisions en base.

## Commandes

| Commande | Rôle |
|---|---|
| `pnpm dev` | Serveur de développement Astro |
| `pnpm build` | Build de production (`@astrojs/node` en local, `@astrojs/vercel` si `VERCEL=1`) |
| `pnpm preview` | Aperçu local Astro |
| `pnpm lint` / `pnpm lint:fix` | ESLint (flat config JS/TS/stylistic) |
| `pnpm typecheck` | Vérification TypeScript (`astro check --tsconfig tsconfig.json`) |
| `pnpm test` | Tests unitaires (Vitest) |
| `pnpm test:e2e` | Tests E2E Playwright (pages publiques + CLI/MCP + 404 admin) |
| `pnpm test:budgets` | Budgets de taille JS/CSS/fonts Astro |
| `pnpm mich` | Client CLI du serveur MCP (`MICH_MCP_TOKEN`, `MICH_MCP_URL`) |

## Conventions

- **Commits** : [Conventional Commits](https://www.conventionalcommits.org/fr/),
  vérifiés par commitlint. Types : `feat`, `fix`, `perf`, `refactor`, `content`,
  `docs`, `test`, `build`, `ci`, `chore`, `style`, `revert`. Description en français.
- **Branches** : flux `feat/*`, `fix/*`, `chore/*` → PR vers `preprod` (CI +
  Vercel Preview) → PR automatique `preprod` → `main` (`.github/workflows/promote-preprod.yml`)
  → `release-please` sur `main`. Aucun push direct n'est autorisé sur `main` ni
  sur `preprod`.
- **Versions** : `release-please` ouvre une PR de release sur `main` et génère
  le `CHANGELOG.md`. SemVer, `0.x` jusqu'à la mise en ligne. Le secret
  `RELEASE_PLEASE_TOKEN` (Fine-Grained PAT) permet aux PRs automatiques
  (promotion `preprod` → `main` et release-please) de déclencher `ci.yml`.
- Astro 7 + Svelte 5 : pages et endpoints dans `src/`, code serveur (DB, services, MCP, utilitaires) dans `server/`, code partagé (types, schémas Zod, logique pure) dans `shared/`.
- Texte de l'interface en français par défaut, traduit via `i18n/locales/`.

## Agent skills

### Issue tracker

Issues and specs are tracked in GitHub Issues (`maxiim3/mich-pizza-2027-astro`) via `gh`. See `docs/agents/issue-tracker.md`.

### Triage labels

Default five-role vocabulary (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context layout (`docs/adr/`). See `docs/agents/domain.md`.

<!-- aidd_project_memory:start -->

[aidd_docs/memory/api.md](aidd_docs/memory/api.md)
[aidd_docs/memory/architecture.md](aidd_docs/memory/architecture.md)
[aidd_docs/memory/auth.md](aidd_docs/memory/auth.md)
[aidd_docs/memory/backlog.md](aidd_docs/memory/backlog.md)
[aidd_docs/memory/codebase-map.md](aidd_docs/memory/codebase-map.md)
[aidd_docs/memory/coding-assertions.md](aidd_docs/memory/coding-assertions.md)
[aidd_docs/memory/database.md](aidd_docs/memory/database.md)
[aidd_docs/memory/deployment.md](aidd_docs/memory/deployment.md)
[aidd_docs/memory/ecosystem.md](aidd_docs/memory/ecosystem.md)
[aidd_docs/memory/project-brief.md](aidd_docs/memory/project-brief.md)
[aidd_docs/memory/testing.md](aidd_docs/memory/testing.md)
[aidd_docs/memory/ui.md](aidd_docs/memory/ui.md)
[aidd_docs/memory/vcs.md](aidd_docs/memory/vcs.md)

<!-- aidd_project_memory:end -->
