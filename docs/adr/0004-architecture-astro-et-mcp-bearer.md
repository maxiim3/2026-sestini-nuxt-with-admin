# ADR-0004 — Architecture Astro 7 + Svelte 5 et serveur MCP Bearer unique

- **Statut** : Accepté
- **Date** : 2027-01-02
- **Tickets liés** : `#93`, `#94`, `#95`, `#96`
- **Remplace partiellement** : [ADR-0001](0001-migration-mich-pizza-et-garde-fous-lancement.md) (stack Nuxt, `/atelier`, animation d'intro), [ADR-0003](0003-seam-mailer.md) (exception lien de connexion)
- **Préserve** : [ADR-0002](0002-reglages-types.md) (réglages typés : lecture tolérante, écriture stricte)

## Contexte

Le repreneur du camion **Mich Pizza** n'utilise pas d'interface d'administration web : le contenu (carte, horaires, fermetures, messages du bandeau, réglages, photos) est entièrement piloté par agent IA ou via `pnpm mich`. Maintenir Nuxt 4, Vue, `@nuxt/ui`, `/atelier` (~7 000 lignes de formulaires), les liens magiques par e-mail et trois tables d'authentification (`users`, `magic_links`, `api_tokens`) ajoutait une surface d'attaque et un poids JS/CSS inutiles sur le site public.

Par ailleurs, la règle d'approbation humaine (`needsHuman`) bloquait les changements sensibles (contact, mentions légales, marque, allergène retiré, archivage, changement de carte active, modification en masse) dans `/atelier/brouillons`, ce qui aurait bloqué ces mises à jour une fois `/atelier` supprimé.

## Décisions

### 1. Site public Astro 7 + îlots Svelte 5 (zéro Nuxt / Vue / Atelier)
- Toutes les pages publiques (`fr`, `en`, `es`, `it`), les pages FR uniquement (`/pignan`, `/vic-la-gardiole`, `/villeneuve-les-maguelone`, `/faq`, `/savoir-faire`, `/montpellier-et-alentours`) et les fiches imprimables (`/print/<modele>`) tournent sur **Astro 7** avec îlots **Svelte 5** hydratés uniquement là où c'est interactif (`Bandeau`, `MenuFilter`, `FindUsSchedule`, `NewsletterForm`).
- `src/styles/global.css` conserve `@import "tailwindcss" source("../");` et les anneaux de focus hors `@layer base` ; `astro.config.mjs` garde `build.inlineStylesheets: 'always'`.
- Les routes `/atelier/**`, `/api/admin/**` et `/api/auth/**` sont supprimées et renvoient `404` avec `Cache-Control: no-store`.
- L'animation de transition `IntroRebrand` (ADR-0001 § 4) est retirée ; la persistance du bandeau passe à `mich:notice:<id>`.
- Les garde-fous `MICH_SITE_LIVE` (ADR-0001 § 1), la marque `DEFAULT_BRAND` sans fallback légal nominatif (ADR-0001 § 2), le feature flag `FEATURES_CONTEST` (ADR-0001 § 3) et l'état de fermeture exceptionnelle (ADR-0001 § 5) sont conservés intacts dans `src/middleware.ts` et `server/utils/site-guard.ts`.

### 2. Authentification Bearer unique (`MICH_MCP_TOKEN`) et suppression des tables auth
- `/mcp` (Streamable HTTP stateless via `@modelcontextprotocol/sdk` et `WebStandardStreamableHTTPServerTransport`) et `/api/agent/media` sont protégés sur **toutes** les méthodes HTTP par un seul secret d'environnement **`MICH_MCP_TOKEN`**.
- Comparaison en temps constant via condensats SHA-256 (32 octets) et `crypto.timingSafeEqual` (`server/utils/mcp-auth.ts`).
- En-têtes systématiques : `Cache-Control: no-store`, `401` + `WWW-Authenticate: Bearer realm="mich-pizza-mcp"` si jeton absent ou invalide, `503` sans fuite de secret si `MICH_MCP_TOKEN` n'est pas configuré.
- L'acteur MCP unique est `{ type: 'mcp', id: null, label: 'owner', role: 'owner' }`. Les portées multi-jetons (`read` / `write` / `publish`) et l'ancien préfixe `sestini_` sont supprimés.
- La migration `server/database/migrations/0004_drop_auth_tables.sql` supprime `api_tokens`, `magic_links` et `users` (dans cet ordre pour `PRAGMA foreign_keys = ON`). `changesets`, `revisions` et `audit_log` n'ont aucune clé étrangère vers `users` ; l'historique existant reste intégralement lisible (`ActorType = 'mcp' | 'system' | 'user' | 'token'`).

### 3. Confirmation explicite en deux étapes pour les changements sensibles
- Les 19 outils MCP existants sont conservés (`site_overview`, `get_menu`, `search_catalog`, `get_schedule`, `list_modal_messages`, `get_history`, `get_settings`, `list_media`, `export_backup`, `get_analytics`, `get_print_document`, `set_pizza_du_moment`, `upsert_pizza`, `add_schedule_exception`, `schedule_modal_message`, `apply_operations`, `preview_operations`, `undo_change`, `decide_draft`).
- `needsHuman` est renommé en **`needsConfirmation`** dans le moteur, les outils MCP et `pnpm mich`.
- Une écriture initiale sensible (`apply_operations`, `upsert_pizza`, `undo_change`, etc.) **ne contourne jamais** la création de brouillon même avec `publish: true` : elle renvoie `status: 'draft'`, `needsConfirmation: [...]` (code de sortie `3` dans `pnpm mich`).
- La publication d'un brouillon sensible via `decide_draft` (`action: 'publish'`) exige explicitement **`confirmSensitive: true`** (`pnpm mich drafts publish <id> --confirm`) après relecture via `preview_operations`.

### 4. Mailer conservé pour le public uniquement (ADR-0003 amendé)
- `server/utils/mailer.ts` (`Mailer` : Resend ou boîte en mémoire) est conservé pour la newsletter et le Grand Jeu dormant.
- L'exception « lien de connexion » d'ADR-0003 disparaît avec la suppression de l'authentification web.

### 5. Réglages typés inchangés (ADR-0002 préservé)
- `shared/domain/settings.ts` reste la source unique de vérité sans Zod (lecture tolérante, écriture stricte, `phoneE164` calculé).

## Conséquences

- **Positives** : disparition complète des dépendances Nuxt/Vue/`@nuxt/ui`/`nuxt-auth-utils`, surface d'attaque réduite à un seul secret `MICH_MCP_TOKEN`, zéro e-mail de connexion à maintenir, conservation intégrale des 19 outils MCP, des sauvegardes JSON/Excel et de la garde de sécurité en deux étapes.
- **Check-list de bascule Vercel** (avant promotion vers `preprod` puis `main`) :
  1. Passer le **Framework Preset** du projet Vercel de `Nuxt.js` à **`Astro`**.
  2. Définir la variable d'environnement **`MICH_MCP_TOKEN`** (secret fort aléatoire) sur Vercel Preview et Production.
  3. Vérifier `DB_URL` / `DB_AUTH_TOKEN` (Turso) et `BLOB_READ_WRITE_TOKEN` (médias).
  4. Lancer la migration `0004_drop_auth_tables` (exécutée automatiquement au premier boot via `readyDb()`).
  5. Vérifier en post-déploiement que `/atelier` renvoie `404` et que `POST /mcp` sans jeton renvoie `401`.
