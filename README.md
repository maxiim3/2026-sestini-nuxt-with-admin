# Mich Pizza

Site de [Mich Pizza](https://www.mich-pizza.fr), camion pizza au feu de bois près de Montpellier :
site public multilingue **Astro 7 + Svelte 5** et **serveur MCP** (`/mcp`, jeton Bearer unique `MICH_MCP_TOKEN`) pour piloter le contenu par IA ou CLI (`pnpm mich`).

- Architecture : [`docs/adr/0004-architecture-astro-et-mcp-bearer.md`](docs/adr/0004-architecture-astro-et-mcp-bearer.md)
- Cahier des charges : [`docs/CDC.md`](docs/CDC.md)
- Serveur MCP : [`docs/MCP.md`](docs/MCP.md) · skill Claude Code : [`.claude/skills/mich-pizza`](.claude/skills/mich-pizza/SKILL.md)
- Guide pour les agents : [`AGENTS.md`](AGENTS.md)

## Démarrer

```bash
pnpm install
pnpm dev            # http://localhost:4321
```

Sans configuration, la base est un fichier SQLite local (`.data/mich.db`, repli sur `.data/sestini.db` s'il est seul présent), migrée et remplie au premier démarrage avec la carte actuelle.
Pour activer `/mcp` et `POST /api/agent/media` en local, définissez `MICH_MCP_TOKEN` dans `.env` ou votre shell.

## Ce qu'il y a dedans

| Partie | Où | Notes |
|---|---|---|
| Site public | `src/pages`, `src/components`, `src/layouts` | Astro 7 + îlots Svelte 5, FR / EN / ES / IT, SSR/ISR, design « Crema & Nero » |
| Domaine | `shared/` | Planning en couches, bandeau, réglages typés (ADR-0002), schémas Zod |
| Base | `server/database` | Drizzle + libSQL (fichier local ou Turso), migration `0004_drop_auth_tables` |
| Écritures | `server/services/operations.ts` | Transactions, révisions, brouillons, confirmation en deux étapes (`confirmSensitive`) |
| API publique | `src/pages/api/public/*`, `src/pages/api/print/*` | Site, SEO, avis, widget, newsletter, impression |
| MCP & médias | `src/pages/mcp.ts`, `src/pages/api/agent/media.ts`, `server/mcp/` | Bearer unique `MICH_MCP_TOKEN`, 19 outils MCP, `pnpm mich` |
| Impression | `src/pages/print/[modele].astro` | Fiches A5 / A4 / A3 prêtes pour PDF |

## Variables d'environnement

| Variable | Rôle | Sans elle |
|---|---|---|
| `DB_URL`, `DB_AUTH_TOKEN` | Base Turso (`libsql://…`) | Fichier local ; sur Vercel, base de démo dans `/tmp` |
| `MICH_MCP_TOKEN` | Secret Bearer unique pour `/mcp` et `POST /api/agent/media` | `/mcp` et `/api/agent/media` répondent `503` |
| `SITE_URL`, `MICH_SITE_LIVE` | Domaine canonique et garde d'indexation (`false` par défaut) | `https://www.mich-pizza.fr` en `noindex` |
| `RESEND_API_KEY`, `RESEND_FROM` | E-mails publics (newsletter / jeu dormant) | Boîte en mémoire (logs) |
| `BLOB_READ_WRITE_TOKEN` | Vercel Blob (photos), store **public** | Photos sur le disque local (`/media/…`) |
| `POSTHOG_KEY`, `POSTHOG_HOST`, `POSTHOG_PERSONAL_API_KEY`, `POSTHOG_PROJECT_ID` | Stats via MCP (`get_analytics`) | Données de démo signalées comme telles |
| `GOOGLE_PLACES_API_KEY`, `GOOGLE_PLACES_PLACE_ID` | Avis Google Places | Liste vide sans erreur |
| `ISR_BYPASS_TOKEN` | Secret optionnel d'invalidation ISR Vercel | Cache ISR 60 s |

Les anciens alias `NUXT_*` listés dans `.env.example` restent lus en transition.

## Commandes

| Commande | Rôle |
|---|---|
| `pnpm dev` / `pnpm build` / `pnpm preview` | Développement, build, aperçu |
| `pnpm lint` / `pnpm typecheck` / `pnpm test` | ESLint, `astro check`, Vitest |
| `pnpm test:e2e` / `pnpm test:budgets` | Playwright (public + CLI/MCP + 404 admin) et budgets de taille |
| `pnpm mich` | Client CLI du serveur MCP |
| `pnpm db:generate` | Nouvelle migration après changement de `server/database/schema.ts` |
| `pnpm assets:brand` / `pnpm assets:screenshots` | Icônes PWA, OG et captures du manifeste |

## Déploiement (Vercel)

1. Passer le **Framework Preset** Vercel de `Nuxt.js` à **`Astro`**.
2. Renseigner `MICH_MCP_TOKEN`, `DB_URL`, `DB_AUTH_TOKEN`, `BLOB_READ_WRITE_TOKEN`.
3. Les migrations (y compris `0004_drop_auth_tables`) s'appliquent automatiquement au premier démarrage.
4. Basculer `MICH_SITE_LIVE=true` uniquement au lancement officiel.
