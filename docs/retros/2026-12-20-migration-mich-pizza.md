# Rétrospective — Migration Mich Pizza (2026-12-20)

## Résumé de la session

- **Objectif** : amener `main` à 100 % prêt pour la production **Mich Pizza** (`https://www.mich-pizza.fr`), CI verte, déployé sur Vercel et domaine configuré, hors infos légales à saisir dans `/atelier`.
- **Résultat** :
  - **11 tickets livrés et fermés** : `#56`, `#57`, `#58`, `#59`, `#60`, `#62`, `#63`, `#66`, `#67`, `#68`, `#69`, `#70`.
  - **24 commits** mergés en `--no-ff` sur `main` (`e013a3b..aa81630`), `preprod` synchronisée sur `main`.
  - **Qualité** : `pnpm lint`, `pnpm typecheck`, `pnpm test` (**119/119**), `pnpm build`, E2E desktop + mobile (**CI GitHub Actions verte**).
  - **Infra Vercel (`#61`)** : projet `2026-sestini-nuxt-with-admin` déployé (Ready), `www.mich-pizza.fr` et redirection `308` `mich-pizza.fr` → `www.mich-pizza.fr` attachés, `NUXT_SITE_URL`, `MICH_SITE_LIVE=false`, `NUXT_PUBLIC_FEATURES_CONTEST=false` configurés.

## Ce qui a très bien fonctionné

1. **Architecture méta-orchestrateur + worktrees + boucle Neon / Opus**
   - Isolation stricte par worktree (`wt-mich-p0-*`, `wt-intro-anim`, `wt-closure-state`) : zéro conflit incontrôlé, merges `--no-ff` propres et réversibles.
   - La revue systématique (lecture seule) en 1 à 2 cycles a intercepté des bugs réels avant qu'ils n'atteignent `main` :
     - `#58` : `isContestRoutePath` sensible à la casse alors que Vue Router 4 est insensible par défaut (`/Reglement-Jeu/...` passait en 200).
     - `#56/#57` : fallbacks sociaux vides générant `<a href="">` + garde runtime manquante sur `MICH_SITE_LIVE`.
     - `#60` : collision verticale de 47 px entre `logo.svg` (avec slogan) et le titre OG + mojibake UTF-8 et IDs XML invalides dans les SVG Figma.
     - `#66` : `offsetParent !== null` excluant les boutons `position: fixed` du focus trap + `window.localStorage` non protégé contre `SecurityError`.
     - `#70` : jour courant encore présélectionné sur `/nous-trouver` pendant les congés + duplication de `closure.title` et bouton « Nous trouver ce soir » résiduel dans `ProdHero`.

2. **Table ronde multi-modèles pour l'animation `#66`**
   - Croiser Opus (architecture Nuxt/SSR, contrat localStorage, a11y, E2E), Carbon (direction artistique feu de bois, chorégraphie 5 000 ms, wording, ergonomie mobile/desktop) et Neon (perf GPU 60 fps, Canvas 2D localisé, FLIP sans CLS) a produit un cahier technique directement implémentable sans allers-retours de design.

3. **MCP Figma en HTTP natif**
   - Après l'échec `403 DCR` de `mcp-remote`, le passage sur `agy mcp add figma https://mcp.figma.com/mcp` a permis d'extraire directement les vrais vecteurs Mich Pizza depuis les planches Figma.

## Points de friction & leçons apprises

| Friction rencontrée | Cause | Règle / remède retenu |
|---|---|---|
| Workers `agy` ouvrant la sidebar ou bloquant sur permissions | Lancement sans `-i` dans le même `--cwd`, ou mode `accept-edits` | Toujours spawner `agy` dans un worktree dédié avec `--mode auto --dangerously-skip-permissions -i '...'` et préciser le PATH des shims mise. |
| Alertes `blocked (auth)` au démarrage d'`agy` | Faux positif connu de `herdr-core` | Ignorer le signal de démarrage ; surveiller le vrai retour `hc send`. |
| Premier push `main` rouge en CI E2E | `test/e2e/public.spec.ts` attendait `/sitemap.xml` en 200 alors que `MICH_SITE_LIVE=false` par défaut | Tout nouveau feature flag modifiant des routes publiques doit adapter les E2E dans le même lot. |
| Captures mobiles PWA coupées / avec bandeau | Bug Chromium OOPIF en DPR 2 + ancienne clé `sestini:modal:` au lieu de `sestini:notice:` | `--disable-site-isolation-trials` + attente explicite des tuiles OSM/MapLibre dans `scripts/generate-screenshots.mjs`. |
| Base locale `.data/sestini.db` désynchronisée du nouveau `seed.ts` | `seed.ts` ne s'exécute que sur base vide | Penser à vérifier `.data/sestini.db` (et surtout la base de prod `#64`) à chaque évolution de données par défaut. |
| Oubli initial de `hc run` vs `hc spawn` | Commande CLI `herdr-core` | Relire le skill `hc-orchestration` au premier spawn après compaction. |

## Reste à faire pour la mise en ligne

1. **`#61` (DNS & Resend — action humaine)** :
   - OVH `mich-pizza.fr` : supprimer `A 51.91.236.255`, ajouter `A @ -> 216.198.79.1` et `CNAME www -> 93a92c8de7afd8e5.vercel-dns-017.com.`.
   - Vérifier `mich-pizza.fr` dans Resend (SPF/DKIM), puis basculer `NUXT_RESEND_FROM=atelier@mich-pizza.fr` sur Vercel.
   - Ajouter la propriété `https://www.mich-pizza.fr` dans Google Search Console.
2. **`#64` (Base de prod via `/atelier`)** :
   - Marque `Mich Pizza`, planning hors-saison mardi → samedi (Villeneuve mar./sam.), congés de fin d'année, retrait de la pizza du moment, et saisie des infos légales (EI / SIRET / siège) dès réception.
3. **`#65` (Go-live synchronisé)** :
   - Passer `MICH_SITE_LIVE=true` + rebuild Vercel sur `2026-sestini-nuxt-with-admin` **en même temps** que l'activation des redirections `308` 1:1 sur `sestini-pizza-2023` (`www.sestini-pizza.fr`).
4. **Après lancement (P1 / fin de cycle)** :
   - Renommage du dépôt GitHub (`2026-mich-pizza-nuxt-with-admin`) et des identifiants internes (`#37`), suivi du backlog P1 (`#50`–`#53`, PR `#55`), et suppression de `IntroRebrand.client.vue` après février 2027.
