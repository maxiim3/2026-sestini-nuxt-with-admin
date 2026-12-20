# ADR-0001 — Migration Sestini Pizza → Mich Pizza et garde-fous de lancement

- **Statut** : Accepté
- **Date** : 2026-12-20
- **Tickets liés** : `#56`, `#57`, `#58`, `#59`, `#60`, `#61`, `#62`, `#63`, `#64`, `#65`, `#66`, `#67`, `#68`, `#69`, `#70`

## Contexte

Le camion pizza **Sestini Pizza** (fermeture fin décembre 2026) est repris début janvier 2027 sous le nom commercial **Mich Pizza** (`https://www.mich-pizza.fr`). Le nouveau site Nuxt 4 + Atelier doit être déployable et testable en avance sur Vercel sans fuiter dans l'index Google avant le go-live synchronisé avec la passerelle 308 de l'ancien site Next.js (`www.sestini-pizza.fr`, dépôt `sestini-pizza-2023`).

De plus, plusieurs contraintes métier structurantes s'imposent :
- Préserver intact le jus SEO des 5 slugs publics historiques (`/la-carte`, `/nous-trouver`, `/pignan`, `/vic-la-gardiole`, `/villeneuve-les-maguelone`) pour des redirections 308 1:1.
- Garder tout le contenu dynamique (carte, horaires, marque, mentions légales, messages, congés) piloté par la base de données via `/atelier` ou `/mcp`, sans données nominatives en dur dans le code.
- Accompagner les clients habitués pendant la transition (janvier → début février 2027) sans nuire au SEO ni au LCP.
- Refléter fidèlement les fermetures exceptionnelles (congés) sur le site public depuis une source unique dans l'atelier.

## Décisions

### 1. Garde globale d'indexation `MICH_SITE_LIVE` (build-time + runtime)
- Variable `MICH_SITE_LIVE` à **`false` par défaut** (`shared/domain/indexation.ts`, `nuxt.config.ts`).
- Tant que `false` : `site.indexable = false`, `robots.txt` `Disallow: /`, en-tête global `X-Robots-Tag: noindex, nofollow`, sitemap désactivé (`404`), `/llms.txt` neutre avec `Cache-Control: no-store`.
- Double garde côté handlers serveur (`server/routes/llms.txt.get.ts`, `server/api/__sitemap__/urls.ts`) vérifiant à la fois `isSiteLive(process.env)` et `getSiteConfig(event).indexable`.
- **Contrainte assumée** : basculer `MICH_SITE_LIVE` ou `NUXT_SITE_URL` sur Vercel impose un **rebuild** (car `nuxt.config.ts` et `i18n.baseUrl` sont évalués au build-time).

### 2. Marque centralisée `DEFAULT_BRAND` et zéro fallback légal nominatif
- Constante unique `DEFAULT_BRAND` dans `shared/domain/brand.ts` (`Mich Pizza`, `Mich`, `https://www.mich-pizza.fr`, `atelier@mich-pizza.fr`) servant uniquement de valeur par défaut quand la base ne surchage pas `site.brand`, préparant le chantier `#51` (réglages typés).
- Suppression totale des fallbacks en dur `EI — Jérémy Sestini`, SIRET et adresse de siège (`shared/domain/legal.ts`, `useSite.ts`, `mentions-legales.vue`). Les mentions légales rendent proprement le nom commercial actif + l'exploitant EI dès que renseigné en base, et masquent sans erreur les champs vides.
- Les liens sociaux (`SiteFooter.vue`, `SocialLinks.vue`) sont gardés par `v-if` pour ne jamais rendre `<a href="">`.

### 3. Archivage du Grand Jeu par feature flag (sans suppression de code)
- `runtimeConfig.public.features.contest = false` par défaut (`NUXT_PUBLIC_FEATURES_CONTEST`).
- Coupure en profondeur : middleware global `app/middleware/contest.global.ts` (normalisation `.toLowerCase()` + préfixes locale `en|es|it` dans `shared/domain/contest.ts`), endpoints `/api/public/contests/*` en 404 / `{ contest: null }`, masquage de la bannière et de l'onglet `/atelier/jeux`, désactivation du seed `noel-2026`.
- Le code reste intact pour une réactivation ultérieure (`#45`).

### 4. Animation de transition Sestini Pizza → Mich Pizza (`IntroRebrand.client.vue`)
- Composant **strictement client** téléporté dans `body` (`z-[60]`), zéro rendu SSR : préserve le LCP du hero, évite tout mismatch d'hydratation et n'injecte aucun texte parasite dans le DOM indexé.
- Logique pure testable dans `shared/domain/intro.ts` : actif jusqu'au `2027-02-07T23:59:59+01:00` (Europe/Paris explicite), plafonné à 3 vues via `localStorage` (`mich:intro-rebrand:v1`, accès défensif `safeLocalStorage()`).
- Coordination avec `WelcomeModal` via `useIntroGate()` (`useState` + `sessionStorage`) pour neutraliser le bandeau d'annonce pendant et après la même visite (y compris navigation SPA et reload), tout en laissant le bouton explicite du footer fonctionnel.
- Accessibilité complète : `role="dialog"`, `inert` sur `#__nuxt`, focus trap compatible `position: fixed`, `Escape`, bouton `Passer l'animation` + croix `Fermer`, mode `prefers-reduced-motion: reduce` ouvrant directement l'état final statique.

### 5. État congés / fermeture exceptionnelle piloté par `schedule_exceptions`
- Source unique : les exceptions `kind = 'closed'` de `schedule_exceptions` saisies dans `/atelier`. Aucune double saisie.
- `shared/domain/schedule.ts` expose `ActiveClosure` (`title` calculé dans le domaine : « Fermé aujourd'hui » si `endsOn === today`, sinon « Fermé jusqu'au <date> », `note`, `endsLabel`) et corrige `relativeLabel()` pour afficher une date complète (« Mardi 5 janvier ») dès J+7 ou en période de fermeture.
- Toutes les surfaces publiques (`TonightBanner`, `ProdHero`, `ProdTonightSection`, `nous-trouver.vue`, `widget.get.ts`) consomment cet état : affichage éditorial charbon/braise, masquage des boutons `Appeler` et `Itinéraire`, conservation de la semaine type sans surligner le jour courant.

### 6. Identifiants internes conservés en P0
- Les clés internes (`sestini:*` dans `localStorage`, `.data/sestini.db`, `BACKUP_FORMAT`, nom du dépôt GitHub, `package.json`, skill `sestini-atelier`) ne sont **pas** renommées en P0 pour éviter tout effet de bord sur la base ou les sessions existantes ; leur renommage est reporté en fin de cycle / P1 (`#37`).

## Conséquences

- **Positives** : déploiement continu sûr sur Vercel avant le lancement officiel ; zéro risque d'indexation prématurée ; bascule go-live réduite à un changement de variable + rebuild (`#65`) ; maintenance éditoriale 100 % autonome dans `/atelier`.
- **Points d'attention / dette assumée** :
  - Après février 2027, prévoir un ticket de suppression du composant `IntroRebrand.client.vue` (pas de code mort permanent).
  - La base de production n'exécute pas `seed.ts` : la bascule des données prod (`#64`) reste une étape humaine explicite via `/atelier`.
  - Le widget PWA (`public/widgets/ce-soir.json`) conserve encore ses actions statiques pendant une fermeture (suivi P2 non bloquant).
