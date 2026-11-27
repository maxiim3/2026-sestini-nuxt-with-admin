# Plan d'orchestration : migration du site de prod (Next) vers Nuxt

Préparé le 27 novembre 2026. Complète `docs/plan-design-prod-en-nuxt.md` (détail visuel des phases) et `docs/migration-depuis-next-2026-11.md` (rattrapage fonctionnel).

Décision prise : les messages de l'atelier s'affichent dans la **modale d'accueil de la prod** (validé par Max le 27/11).
Le travail se fera dans un **fil dédié**, pas dans celui-ci.

---

## 1. Objectifs et définition de « fini »

| Objectif | Mesure de « fini » |
|---|---|
| Rendu identique à la prod | Diff visuel Playwright prod contre Nuxt, sous 2 % par page, en desktop 1440 et en mobile 390, puis validation de Max en revue guidée |
| Aucun bug introduit | typecheck, lint, vitest et e2e verts, plus les règles ast-grep vertes, à chaque lot |
| Aucune dette | Plus de jetons crema/nero ni de code mort, dépendances inutilisées retirées, aucune donnée codée en dur |
| Meilleures performances que la prod | Chaque indicateur au moins égal à la mesure de référence de la prod (voir § 5), avec un budget JS tenu |
| Services migrés | Événements PostHog avec les **mêmes noms et propriétés** que la prod, variables d'environnement en place sur Vercel (Preview), avis Google, redirections et en-têtes de sécurité |

| **Atelier intact** | Toutes les pages de l'atelier, l'impression, le MCP et l'IA fonctionnent et ont le même rendu qu'avant. `test/e2e/atelier.spec.ts` vert sans modification (hors aperçu de la modale) |
| **Mix SSR/SSG gardé** | Chaque route a un mode de rendu explicite dans `routeRules` (§ 6 bis). Contenu à jour quelques secondes après une publication dans l'atelier |

Garde-fou permanent : **rien en production**. sestini-pizza.fr reste sur le projet Vercel `sestini-pizza-2023` jusqu'à un go explicite de Max.

---

## 2. Rôle de chaque outil

### rtk (toutes les commandes de tous les agents)

- Chaque commande shell d'un exécutant passe par `rtk`, ce qui compresse la sortie : `rtk git …`, `rtk pnpm typecheck`, `rtk pnpm test`, `rtk pnpm test:e2e`, `rtk pnpm lint`, `rtk ast-grep …`, `rtk repomix …`.
- L'objectif : des exécutants qui gardent du contexte pour le code, et des rapports d'erreurs courts que l'orchestrateur relit vite.
- La règle est écrite dans chaque brief d'exécutant (§ 7), puisque les agents externes (Cursor, Antigravity, Grok) ne lisent pas `RTK.md`.

### ast-grep (inventaire, garde-fous, parité)

1. **Inventaire avant migration** (lot L0), une liste de contrôle par fichier source :
   - `useEffect($$$)` (61), `useState($$$)` (9), `motion.$X` (31), `posthog.capture($E, $$$)`, `process.env.$V`, imports `next/*` et `react-icons/*`.
   - Chaque occurrence doit avoir son équivalent Vue, ou une justification écrite de sa suppression.
2. **Règles de projet** (`sgconfig.yml` + `rules/*.yml`, lancées en CI via `ast-grep scan`) :
   - pas de classe `crema` ni `nero` dans `app/` hors atelier ;
   - pas de `posthog.capture` direct dans les composants, on passe par `data-track` (le plugin existant) ;
   - pas d'`<img>` brut sur le site public, on utilise le composant image ;
   - pas de tableau de pizzas, horaires ou lieux en dur dans `app/components` ou `app/pages`, tout vient de `useSite()` ;
   - pas de `console.log` ;
   - pas de `any` dans les nouveaux fichiers.
3. **Parité PostHog** : un script compare les noms d'événements de Next (`posthog.capture("…")` et `event={"…"}`) à ceux de Nuxt (`data-track="…"`). Il échoue en cas d'écart.

### repomix (contexte économe pour les exécutants)

- Un squelette compressé par lot, ciblé avec `--include` : `rtk repomix --include "<fichiers du lot>" --compress --no-file-summary -o <scratchpad>/lot-N.xml`.
- Il est joint au brief. L'exécutant ne lit en entier que les fichiers qu'il porte, ce qui économise environ 70 % de tokens.
- Un squelette du côté Nuxt (`app/composables`, `app/utils`, `server/api/public`) sert à connaître les API de données disponibles.

### Serena (navigation par symboles, nettoyage sûr)

- Activé **par projet seulement** (`.mcp.json` du dépôt Nuxt, après accord), avec le dashboard pour suivre les appels.
- Usages qui en valent la peine ici, malgré des dépôts de moins de 50 000 lignes :
  - `find_referencing_symbols` avant de supprimer un composant Crema & Nero ;
  - `safe_delete_symbol` et `rename_symbol` pendant le lot de nettoyage ;
  - `get_diagnostics_for_file` après chaque gros portage.
- L'orchestrateur seul l'utilise. Pas les exécutants, pour éviter environ 3 500 tokens de schémas par tour.

### Autres outils

| Outil | Usage | État |
|---|---|---|
| Playwright (déjà dans le projet) | Captures de référence de la prod, `toHaveScreenshot` prod contre Nuxt, e2e | Prêt |
| MCP PostHog (claude.ai) | Lister les insights et tableaux de bord qui utilisent chaque événement, vérifier l'arrivée des événements en Preview | Prêt |
| MCP Vercel et CLI `vercel` | Variables d'environnement par environnement, déploiements Preview | Prêt |
| `knip` | Exports, fichiers et dépendances inutilisés | **Absent**, installation à valider (via `pnpm dlx`, sans installation globale) |
| `unlighthouse` ou Lighthouse CI | Mesures de performance de toutes les pages, prod et Nuxt | **Absent**, installation à valider (via `pnpm dlx`) |
| Skills `/code-review`, `/security-review`, agent `code-reviewer` | Revues en lecture seule | Prêts |

---

## 3. Prévention des bugs

À chaque lot, dans cet ordre, avant de rendre la main à l'orchestrateur :

```
rtk pnpm typecheck  →  rtk pnpm lint  →  rtk ast-grep scan  →  rtk pnpm test  →  rtk pnpm test:e2e --grep <lot>  →  diff visuel du lot
```

- **TDD pour la logique** (skill `tdd`) : « ouvert ce soir », sélecteur de jour, filtres de la carte, slug et JSON-LD des pages ville, fourchette de prix. On écrit le test d'abord, en reprenant les cas du code Next.
- **Contrat de données** : les exécutants n'utilisent que les types de `useSite()`. Aucune modification du schéma de base sans l'orchestrateur.
- **Périmètre fermé** : chaque brief liste les fichiers autorisés. L'orchestrateur rejette tout diff qui en sort.
- **Revue croisée** : le relecteur est toujours d'une autre famille de modèles que l'implémenteur (§ 6).

---

## 4. Zéro dette

- **Lot L8 dédié au nettoyage**, en fin de parcours :
  - suppression des composants, jetons et polices Crema & Nero **que l'atelier n'utilise pas** (via Serena `find_referencing_symbols`, puis `safe_delete`) ;
  - suppression des tests e2e devenus caducs ;
  - `knip`, puis suppression des dépendances inutiles.
- Les règles ast-grep restent dans la CI après la migration : la dette ne revient pas.
- **Pas de doublons** : un seul composant par concept (logo, bouton d'appel, lien d'itinéraire), réutilisé partout.
- On met à jour `AGENTS.md` et le cahier des charges : le design de référence devient « site de prod », et Crema & Nero passe en archive sur la branche `design/crema-nero`.

---

## 5. Performances : faire mieux que la prod

**Mesure de référence d'abord** (lot L0) : Lighthouse mobile et desktop sur les 4 types de pages de sestini-pizza.fr, plus le poids du JS. Les objectifs ci-dessous sont des cibles, pas des mesures.

| Levier | Prod (Next) | Nuxt cible |
|---|---|---|
| Animations | `framer-motion` (31 usages, bibliothèque lourde) | CSS + directive `v-reveal` (IntersectionObserver), 0 ko de bibliothèque |
| Icônes | `react-icons` + 23 composants | `@nuxt/icon` avec seulement les icônes utilisées, ou SVG inline |
| Images | `next/image`, `next-cloudinary` | `@nuxt/image` (AVIF/WebP, `sizes`, `fetchpriority=high` sur le héros), **à valider** (nouvelle dépendance) |
| Polices | Inter, Cinzel, Cinzel Decorative, Manrope via Google | Auto-hébergées (déjà en place), sous-ensemble latin, préchargement de la seule police du héros, Cinzel Decorative remplacée par le logo SVG si possible |
| Modale et vidéo | Chargées avec la page | `LazyWelcomeModal` et vidéo chargées à l'interaction ou à la visibilité |
| Avis Google | Appel à l'API Places au rendu | Route serveur avec cache (`routeRules` / `cachedEventHandler`, 24 h) |
| Rendu | SSR Next | `routeRules` avec cache `swr` sur les pages publiques, invalidé quand l'atelier publie |

Budget proposé : LCP mobile sous 2,0 s, CLS sous 0,05, INP sous 200 ms, JS initial des pages publiques sous 90 ko gzip. Lighthouse Performance au moins égal à la prod, page par page.

---

## 6. Services et environnements à migrer

### PostHog : parité des événements (relevé par ast-grep)

| Événement prod (Next) | Propriétés | Nuxt aujourd'hui | Action |
|---|---|---|---|
| `call_clicked` | `placement` | ✅ `call_clicked` | Vérifier que `placement` a les mêmes valeurs |
| `maps_clicked` | `placement`, `city` | ⚠️ renommé `directions_clicked` | **Reprendre `maps_clicked`**, sinon les insights PostHog cassent |
| `home_directions_clicked` | — | ❌ | Reprendre |
| `location_day_selected` | — | ✅ | Vérifier les propriétés |
| `menu_filter_toggled` | — | ✅ | Vérifier les propriétés |
| `menu_category_selected` | — | ❌ | Reprendre |
| `menu_cta_clicked` | — | ❌ | Reprendre |
| `site_shared` | — | ❌ | Reprendre (bouton Partager) |
| `test_event`, `burrito_considered`, `user_logged_*` | — | — | Ne pas reprendre (anciens tests) |

- **Avant de coder** : avec le MCP PostHog, lister les insights et tableaux de bord de la prod, puis les événements et propriétés qu'ils utilisent. C'est la liste qui fait foi.
- **Même projet PostHog ou projet séparé pour la bêta ?** Décision de Max. Proposition : la même clé en Preview avec une propriété `site_version: nuxt` enregistrée au démarrage, pour comparer les deux sites sans mélanger.
- La prod Next utilise `NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN` et `NEXT_PUBLIC_POSTHOG_HOST`. Nuxt utilise `NUXT_PUBLIC_POSTHOG_KEY` et `NUXT_PUBLIC_POSTHOG_HOST`, plus `NUXT_POSTHOG_PERSONAL_API_KEY` et `NUXT_POSTHOG_PROJECT_ID` pour les statistiques de l'atelier. Le mode de Nuxt (sans cookie, `persistence: memory`) est à comparer à celui de Next.

### Autres services

| Service | Prod (Next) | Nuxt | Action |
|---|---|---|---|
| Google Analytics | `NEXT_PUBLIC_GOOGLE_ANALYTICS` | Absent (choix sans cookie) | **Décision Max** : l'abandonner (recommandé, PostHog suffit) ou le garder avec un bandeau de consentement |
| Avis Google (Places) | `API_KEY` + `PLACE_ID`, appel au rendu | Absent | Route serveur avec cache. `NUXT_GOOGLE_PLACES_KEY` et `NUXT_GOOGLE_PLACE_ID` côté serveur uniquement |
| Google Maps (Nous trouver) | `NEXT_PUBLIC_API_KEY` **exposée au client** | À vérifier | Clé restreinte par domaine (référent) dans Google Cloud. Vérifier les restrictions actuelles |
| Cloudinary | `next-cloudinary` (`ImagePlaceHolder`) | Vercel Blob | Vérifier quelles images en dépendent, puis les migrer vers Blob ou `public/` |
| Redirections | `middleware.ts` : `/home` et `/accueil` vers `/` | — | `routeRules` en redirection 301 |
| En-têtes de sécurité | `next.config.js` (nosniff, SAMEORIGIN, Referrer-Policy, Permissions-Policy) | À vérifier | `routeRules` `headers` ou `nuxt-security`, **à valider** |
| Sitemap, robots, manifest, `llms.txt`, Open Graph, favicons | `next-sitemap`, `app/manifest.ts`, `app/llms.txt/route.ts`, `public/*` | Modules sitemap, robots et PWA présents | Ajouter les pages ville au sitemap et porter `llms.txt` |
| Vercel | Projet `sestini-pizza-2023` (domaine prod) | Projet `2026-sestini-nuxt-with-admin` | Variables d'environnement en **Preview et Development** seulement. Production intouchée |
| Turso, Resend, Blob, MCP du site | — | Déjà en place | Rien |

---

## 6 bis. L'atelier (admin) est conservé tel quel

Ce qui ne change pas : `app/pages/atelier/*`, `app/layouts/admin.vue`, `app/components/admin/*`, `app/components/print/*`, `server/`, `database/`, le MCP et l'IA. Ces chemins sont **interdits** dans les briefs, sauf les exceptions ci-dessous.

| Point de contact entre l'atelier et le site | Fichier | Traitement |
|---|---|---|
| Police des titres (`font-display`, 20 occurrences) | Pages de l'atelier | **Jeton propre à l'atelier** (`--font-admin-display`), défini dans le layout `admin.vue`. L'atelier garde exactement sa police actuelle, le site public change la sienne |
| Couleurs `charbon` | `app/layouts/admin.vue` | On garde ce jeton tant que l'atelier l'utilise. Le nettoyage L8 ne touche qu'aux jetons orphelins |
| Aperçu des messages | `messages.vue` → `AdminModalPreview` | Seule évolution : l'aperçu montre la **modale de prod** (L2) au lieu du bandeau |
| Aperçu de la carte | `atelier/carte.vue` → `MenuSection` | Si la carte publique change de composant, l'aperçu suit (L4). Sinon on ne touche à rien |
| Impression | `PrintModel`, `app/components/print/*` | Indépendant du site, on n'y touche pas |
| Statistiques PostHog de l'atelier | Variables serveur `NUXT_POSTHOG_*` | Rien. Elles lisent les mêmes événements, d'où l'importance de garder les noms de la prod |

Contrôles propres à l'atelier :

- capture de chaque page de l'atelier en **L0**, puis diff visuel en **L9**, sous 1 % hors aperçus ;
- `test/e2e/atelier.spec.ts` lancé à chaque lot, en plus des tests du lot ;
- règle ast-grep : aucun fichier `app/pages/atelier/**` dans un diff de lot sans mention dans le brief.

---

## 6 ter. Rendu : garder le mix SSR/SSG

La prod Next est surtout statique : la carte est figée (`revalidate = false`), les pages ville sont générées au build (`generateStaticParams`), les avis Google sont revalidés tous les 10 jours et `llms.txt` est statique. Le « ce soir » se calcule côté client.

Le Nuxt actuel n'a **aucune `routeRules`** : tout est en SSR à chaque requête. On retrouve le mix de la prod, adapté au fait que le contenu vient de l'atelier. Un SSG pur imposerait un rebuild à chaque modification de carte.

| Route | Mode | Pourquoi |
|---|---|---|
| `/`, `/la-carte`, `/nous-trouver`, `/[city]` (et versions i18n) | **ISR Vercel** (`isr: true`), invalidé à la publication dans l'atelier | Statique comme en prod, mais à jour quelques secondes après une modification |
| `/mentions-legales`, `/llms.txt`, `/sitemap.xml`, `/robots.txt` | **SSG** (`prerender: true`) | Ne changent qu'au déploiement |
| Morceaux qui dépendent de l'heure (« ouvert ce soir », compte à rebours, jour sélectionné) | **Côté client** (`<ClientOnly>` ou `/api/public/tonight` avec `swr: 60`) | Une page en cache ne peut pas savoir l'heure. C'est ce que faisait la prod |
| Avis Google | Route serveur avec `cachedEventHandler`, 10 jours | Même durée que la prod |
| `/atelier/**`, `/print/**`, `/api/**` (hors public), `/mcp` | **SSR sans cache** (inchangé) | Contenu privé et sessions |

Points de vigilance :

- **Invalidation** : à chaque publication, l'atelier appelle la revalidation Vercel (jeton de contournement `nitro.vercel.config.bypassToken`) pour les routes concernées. Le mécanisme exact est **à vérifier en Preview** avant d'en dépendre. En secours : un TTL court (`isr: 60`).
- **Fuite de session dans le cache** : rien qui dépende du visiteur (bouton « retour à l'atelier » pour l'admin connecté, aperçu de brouillon) ne doit être rendu côté serveur sur une page ISR. Ces éléments passent côté client. Un test e2e le vérifie : page publique demandée connecté puis déconnecté, même HTML.
- **Pages ville** : la liste des villes vient des lieux de l'atelier. Une nouvelle ville est servie à la première visite, puis mise en cache, et ajoutée au sitemap.
- **Mesure** : en L7, `x-vercel-cache: HIT` sur les pages publiques et un TTFB comparé à la prod.

Ce travail entre dans **L6** (`routeRules`, invalidation, avis Google) et **L7** (vérification).

---

## 7. Orchestration : orchestrateur et exécutants

### Modèles disponibles (vérifiés le 27/11/2026)

| Outil | Modèles | Accès |
|---|---|---|
| Claude Code (ce poste) | Opus 5.5, Sonnet 5.5, Haiku 5.5 | Sous-agents natifs, worktrees |
| Cursor Agent (`cursor-agent`) | `composer-2.5`, `grok-4.7-*`, `gpt-5.6-sol-*`, `gpt-5.3-codex-*` | `cursor-agent -p --model <id>`. Hors sandbox (réseau `api2.cursor.sh`) |
| Antigravity (`agy`) | `gemini-4-neon-*`, `gemini-4-carbon-*`, `gemini-4-argon-*`, `gemini-4-hydrogen-*`, `gemini-pro-orchestrator-*`, `gemini-3.8-flash-*` | `agy -p --model <id>`. Hors sandbox (il ouvre un port local) |
| Grok CLI (`grok`) | `grok-4.7` | **Non authentifié** : lancer `! grok login`. Sinon passer par Cursor (`grok-4.7-medium`) |

Je ne connais pas les profils respectifs de Neon, Carbon, Argon et Hydrogen. La table ronde du plan (L0b) sert aussi à les situer, sur une même tâche, avant de leur confier du code.

### Rôles

| Rôle | Modèle | Pourquoi |
|---|---|---|
| **Orchestrateur** | Opus 5.5 (fil dédié Claude Code) | Découpe, rédige les briefs, fusionne, fait tourner les contrôles, garde la vue d'ensemble, utilise Serena et les MCP PostHog et Vercel |
| Exécutant principal | Sonnet 5.5 (sous-agents Claude Code en worktree) | Portage React vers Vue fiable, suit bien les conventions du dépôt |
| Exécutant mécanique | Haiku 5.5 | Captures, inventaires ast-grep, correspondance des icônes, mise à jour des sélecteurs e2e, variables d'environnement |
| Implémentation alternative | Composer 2.5 (Cursor) | Rapide sur l'interface, sert de deuxième proposition sur les composants subjectifs |
| Relecteur « chasse aux bugs » | Grok 4.7 | Œil d'une autre famille, revue adverse |
| Relecteur de plan et d'architecture | Gemini 4 (Neon ou Carbon, selon L0b) via `agy` | Double vérification du plan et des choix de perf |
| Relecteur final (option) | GPT-5.6 Sol ou Codex 5.3 (Cursor) | Troisième regard sur la PR finale |

### Trois modes de travail

1. **Table ronde** (décisions) : le même dossier (plan, ou choix d'architecture) est soumis séparément à Opus, Gemini 4 Neon, Gemini 4 Carbon et Grok 4.7.
   - Chacun écrit `docs/revues/<sujet>-<modele>.md`.
   - L'orchestrateur fait la synthèse (accords, désaccords, angles morts) et Max tranche.
   - Utilisée deux fois : sur ce plan (L0b) et sur la PR finale (L9).
2. **Implémentations concurrentes** (composants subjectifs seulement) : Sonnet 5.5 et Composer 2.5, chacun dans son worktree, sur le même brief.
   - Départage : diff visuel, poids JS et Lighthouse, lisibilité du code, puis choix de Max sur captures.
   - Réservé à L3 (héros de l'accueil et modale) et à L4 (la carte), pour maîtriser le coût.
3. **Relectures croisées** (chaque lot) : le relecteur n'est jamais de la famille de l'implémenteur.
   - Code Claude → relu par Grok 4.7 ou Gemini.
   - Code Composer → relu par l'agent `code-reviewer` (Claude, lecture seule).
   - Sortie : une liste de problèmes classés. L'exécutant corrige, l'orchestrateur vérifie.

### Brief type d'un exécutant

```
Lot : L<n> — <nom>
Branche : lot/<n>-<nom> (worktree), depuis feat/design-prod
But : <une phrase>
Fichiers autorisés : <liste>      Interdits : database/, app/pages/atelier/ (sauf mention)
Références : captures public/_maquette/prod/<page>-{desktop,mobile}.png
Contexte : squelette repomix lot-<n>.xml + types de useSite()
Skill autorisée : tdd (seams : <liste>) | aucune   — voir docs/consigne-orchestrateur.md, « Skills »
Règles : commandes via rtk ; contenu via useSite()/i18n ; tracking via data-track avec les noms du tableau PostHog ; aucune dépendance ajoutée
Fini quand : typecheck, lint, ast-grep scan, tests et e2e du lot verts ; diff visuel < 2 % ; rapport de 10 lignes max (fait, écarts, doutes)
```

---

## 8. Lots, séquence et attribution

```
L0   Préparation           Haiku       captures prod, Lighthouse de référence, inventaire ast-grep,
                                       squelettes repomix, liste des variables d'environnement, insights PostHog (MCP)
L0b  Table ronde du plan   Opus + Gemini Neon/Carbon + Grok   → Max tranche
L1   Fondations            Sonnet      thème, polices, logos, icônes, règles ast-grep en CI   (revue : Grok)
L2   Layout + modale       Sonnet      en-tête, pied de page, TonightBanner, barre d'appel, modale (revue : Gemini)
──── en parallèle, 4 worktrees ────
L3   Accueil               Sonnet ∥ Composer (double implémentation)                  (revue croisée)
L4   Carte + Nous trouver  Sonnet ∥ Composer pour la carte, Sonnet seul pour Nous trouver
L5   Pages ville + SEO     Sonnet, TDD  (JSON-LD, sitemap, llms.txt)                  (revue : Grok)
L6   Services + rendu      Sonnet      PostHog (parité), avis Google, redirections, en-têtes, variables Vercel Preview,
                                       routeRules ISR/SSG + invalidation depuis l'atelier (§ 6 ter)   (revue : Opus)
──────────────────────────────────
L7   Performances          Opus        mesure contre la référence, corrections ciblées
L8   Nettoyage dette       Sonnet + Serena (orchestrateur)   knip, safe_delete, règles ast-grep finales
L9   Vérification finale   Table ronde de revue (Grok, Gemini, GPT-5.6 Sol) + /code-review + /security-review
                           → revue guidée avec Max (desktop et mobile côte à côte) → PR vers preprod
```

Durée estimée : 2 à 3 jours, revues comprises. L3 à L6 se font en parallèle, ce qui compense le temps des revues.

---

## 8 bis. Apports du rattrapage (session « retirer-avertissement-nuit-retro », 27/11)

Détail dans `docs/migration-depuis-next-2026-11.md`. Ce qui s'ajoute aux lots :

| Lot | Ajout |
|---|---|
| L0 | **Contenu d'abord**, avec l'accord de Max : Tartufo seule pizza du moment (19,50 €), Pesto d'Inverno retirée, supplément « Légumes, Crème de potimarron, Amandes effilées ». À faire dans l'atelier **et** dans le seed `server/database/seed/legacy.json`, qui a encore l'ancienne carte |
| L5 | Pages ville : **mêmes slugs que Next** (`citySlug`), car ces URL sont indexées. On reprend `getAllCityPages`, `getCityPageBySlug`, `getCityPageJsonLd` et `buildCityFaq` : canonical `/<slug>`, OG, horaires, appel, itinéraire, FAQ, JSON-LD Restaurant `@id …/<slug>#restaurant`, sitemap |
| L5 | JSON-LD (`server/services/seo.ts`) : fourchette de prix limitée aux pizzas actives (l. 27). `closes` (21 h mer.–jeu., 22 h ven.–dim.) **seulement après confirmation de Jérémy** |
| L3 | Meta description de l'accueil = `DEFAULT_DESCRIPTION` de Next (commit `c1289c8`), moins de 160 caractères |
| L4 | Correctif des filtres Spéciales et Suppléments sur mobile (commit Next `26443a1`) |
| L6 | Événement supplémentaire `home_call_clicked`, en plus de `call_clicked` + `placement` |
| L9 | Juste avant toute bascule : refaire la comparaison des commits Next postérieurs à `51f1bce` |

Hors périmètre tant que Max n'a pas décidé : la page `app/evenements/` (événements et privatisation, non commitée côté Next) et les essais `app/new*` et `app/(new-landings)`. On ne migre pas Next vers Vite+ : on termine ce projet Nuxt.

## 9. Décisions à prendre et prérequis

| # | Sujet | Proposition |
|---|---|---|
| 1 | Google Analytics | L'abandonner, PostHog suffit et on garde un site sans cookie |
| 2 | PostHog : même projet ou projet bêta | Même projet + propriété `site_version` |
| 3 | Installations ponctuelles (`knip`, `unlighthouse` via `pnpm dlx`) | OK, rien d'installé globalement |
| 4 | Nouvelles dépendances (`@nuxt/image`, éventuellement `nuxt-security`) | `@nuxt/image` oui ; `nuxt-security` seulement si `routeRules` ne suffit pas |
| 5 | Authentification Grok CLI | `! grok login`, ou passer par Cursor |
| 6 | Pousser `design/crema-nero` sur GitHub | À faire depuis le fil d'exécution (le sandbox bloque SSH ici) |
| 7 | Pages ville : français seulement ou multilingue | Français seulement d'abord (mêmes URL que la prod), langues ensuite |
| 8 | Horaires de fermeture (`closes`) dans le JSON-LD | À confirmer par Jérémy |
| 9 | Page Événements / privatisation | À décider : la porter dans cette migration ou plus tard |
| 10 | Invalidation du cache | Revalidation Vercel testée en Preview, TTL d'une minute en secours |
