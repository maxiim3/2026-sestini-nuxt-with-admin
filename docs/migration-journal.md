# Journal de migration — Next → Nuxt & Refonte Homepage

Démarré le 27 novembre 2026 sur `feat/design-prod`.

## Vérification Junie CLI
- Lecture de `~/.junie/settings.json` : contient uniquement `sessionCount`, `ecoModePerModel`, `subagentsMode`, `shareAnonymousStatistics`. Aucun provider/modèle n'est indiqué dans ce fichier, donc **Junie reste en réserve** (non invoqué tant que le provider n'est pas confirmé hors API Anthropic).

## Phase 1 — Brique Emails, White-label, Lot L0 & Refonte Homepage Neon

### Commits sur `feat/design-prod`
- `1a5a10e` — `feat(emails): ajouter collecte d'emails, réglage marque et maj seed`
  - Table Drizzle `newsletter_subscribers` + migration `0001_sharp_wonder_man.sql`
  - Service `server/services/subscribers.ts` + `POST /api/public/subscribe` (rate-limit, honeypot, Resend) + `GET /api/public/unsubscribe` + `GET /api/admin/subscribers` (JSON/CSV)
  - `site.brand` ajouté dans `SITE_SETTINGS` (`server/database/seed.ts`)
  - `legacy.json` / `translations.json` : `La Tartufo` active en Pizza du Moment, `La Pesto d'Inverno` archivée/retirée de la carte active (15 pizzas + 1 PDM active = 16 articles sur `/la-carte`), supplément légumes sans crème de pesto
  - `playwright.config.ts` : `E2E_PORT` configurable
- `a8946c2` — `chore(l0): ajouter inventaire Next et contrôle SFC Vue`
  - `docs/revues/inventaire-next.md` (`ast-grep` sur `sestini-pizza-2023` : 58 `useEffect`, 8 `useState`, 31 `motion.*`, 30 `posthog.capture` / `event=`, 8 `process.env`)
  - `scripts/check-vue-rules.mjs` (`pnpm check:vue`) basé sur `vue/compiler-sfc`
  - Squelettes `repomix --compress` dans `/tmp/sestini-repomix/`
  - 10 captures de référence de `https://www.sestini-pizza.fr` dans `public/_maquette/prod/` (desktop 1440×900 & mobile 390×844)
- `a2e8ac3` — `test(e2e): ajuster le décompte de la carte (15 pizzas + PDM active)`

### Branche isolée `feat/redesign-homepage-neon` (worktree `.claude/worktrees/redesign-neon`)
- `712b91a` — `feat(accueil): refonte homepage feu vif par gemini 4 neon`
  - Conception & implémentation par **Gemini 4 Neon** (`agy --model=gemini-4-neon-high`) : 6 composants `app/components/home-neon/*.vue`, `app/pages/index.vue`, `app/assets/css/main.css`, `app/components/site/CallBar.vue`, clés `neon.*` en `fr`/`en`/`es`/`it`, visuels optimisés dans `public/images/neon/`.
  - **Revue croisée Grok 4.7** (`cursor-agent --model grok-4.7-medium`) dans `docs/revues/redesign-neon-grok.md` : 4 correctifs appliqués (`newsletter_subscribed` déclenché uniquement sur succès API, accessibilité `tablist`/`tabpanel` + clavier, contraste jours fermés relevé, `aria-label` note Google et `alt=""` sous `<figcaption>`).
  - **Vérifications après dernière modif** :
    - `rtk pnpm typecheck` : ✅ 0 erreur
    - `rtk pnpm lint` : ✅ 0 erreur
    - `rtk pnpm test` : ✅ 7 fichiers, 44/44 tests passés
    - `check:vue` : ✅ 52 fichiers `.vue`, 16 `data-track`, 0 erreur
    - `rtk pnpm build` : ✅ OK (37,3 s)
    - `rtk pnpm test:e2e` : ✅ 16/16 passés (26,0 s)
    - Playwright interactif (`/`, 1440×900 & 390×844) : ✅ `h1Count=1`, `0` débordement horizontal, dock 7 jours interactif OK, `POST /api/public/subscribe` → `200`
    - Captures : `public/_maquette/neon/home-desktop.png` et `public/_maquette/neon/home-mobile.png`

## Phase 2 — Portage du design Prod sur `feat/design-prod` (Vagues 1–3, Review & Comparaison visuelle)

### Commits sur `feat/design-prod`
- `3406788` — `feat(socle): ajouter thème prod, logos SVG, domaine villes, avis Google et parité PostHog`
  - Palette Tailwind v4 `coconut` / `woodsmoke` / `spice` + tokens sémantiques `prod-*` + polices `Cinzel` / `Cinzel Decorative` / `Inter` (`app/assets/css/main.css`)
  - Composable `useBrand()` lisant `settings['site.brand']`
  - Logos SVG fidèles (`app/components/site/logo/{MainLogo,LogoMinify,LogoRounded}.vue`, correction du tracé `Z` dans `LogoMinify`)
  - Atomes `ProdSectionTitle.vue` et `ProdActionButton.vue`
  - Domaine villes françaises `shared/domain/city.ts` (`officialCity`, `citySlug`, `getCityPages`, `getCityPageBySlug`) + JSON-LD `cityPageJsonLd` + endpoint `/api/__sitemap__/urls` + `/api/public/seo?type=city&slug=...` + TDD `test/unit/city.test.ts`
  - Service `server/services/reviews.ts` & `/api/public/reviews` + `test/unit/reviews.test.ts`
  - Parité PostHog (`site_version: 'nuxt'`) et `routeRules` (`301` `/home` et `/accueil`, en-têtes sécurité, `no-store` `/atelier/**`, `/print/**`, `/api/admin/**`, `/mcp`, ISR conditionnel Vercel)
- `6b2d189` — `feat(layout): porter header, footer, barre d'appel, bannière ce soir et modale bienvenue`
  - `SiteHeader.vue`, `SiteFooter.vue`, `SocialLinks.vue`, `ShareButton.vue`, `CallBar.vue`, `TonightBanner.vue`, `WelcomeModal.vue`, suppression de `SiteNotice.vue`, mise à jour `app/layouts/default.vue`
- `4fc5647` — `feat(pages): porter accueil, la carte, nous trouver et pages villes prod`
  - `app/pages/index.vue` + 6 sections `app/components/home/Prod*.vue` (avec collecte discrète d'e-mails `POST /api/public/subscribe` en pied d'accueil)
  - `app/pages/la-carte.vue`, `app/components/menu/{MenuPizza,MenuBaseTitle}.vue` (catégories Pizzas/Boissons, 5 filtres avec icône œil, allergènes pâte en tête)
  - `app/pages/nous-trouver.vue` (sélecteur de jour, carte OSM interactive, planning extensible sans heure de fermeture)
  - `app/pages/[city].vue` (`/pignan`, `/vic-la-gardiole`, `/villeneuve-les-maguelone`)
  - Mise à jour de `test/e2e/public.spec.ts`

### Relecture croisée Opus (`docs/revues/design-prod-review.md`) & Contrôle visuel
- **Relecture Claude Opus (effort medium via `deleguer.sh`)** + correctifs appliqués :
  - Suppression des avis Google de secours fictifs (`reviews: []` si clé API absente ou erreur) et mise en cache 10 jours strictement conditionnée à `source === 'google'`
  - Résilience des pages villes via `typicalWeek` + `locations` (plus de 404 pendant une fermeture exceptionnelle) et restriction i18n `defineI18nRoute({ locales: ['fr'] })` sur `[city].vue`
  - Restauration des chemins i18n `/es/carta` et `/it/menu` sur `la-carte.vue`
  - Attribut `inert` sur `CallBar` masquée, focus initial + verrouillage du scroll + traduction `tr()` + rendu des `modal.ctas` sur `WelcomeModal.vue`, parité `data-track-source` sur `ProdActionButton.vue`
- **Contrôle visuel Playwright** (`public/_maquette/nuxt-prod/*` vs `public/_maquette/prod/*`) :
  - Correction des noms auto-importés Nuxt (`SiteLogoMainLogo`, `SiteLogoRounded`, `SiteLogoMinify`) et du champ `tr(supp, 'label')` pour afficher tous les intitulés de suppléments sur `/la-carte`.

### Vérifications finales post-édition
- `rtk pnpm typecheck` : ✅ 0 erreur TypeScript
- `rtk pnpm lint` : ✅ 0 erreur ESLint
- `rtk pnpm test` : ✅ 9 fichiers, 50/50 tests passés
- `rtk pnpm check:vue` : ✅ 62 fichiers `.vue` analysés, 18 `data-track` recensés, 0 erreur
- `rtk pnpm build` : ✅ OK (35,9 s)
- `E2E_PORT=3466 CHROMIUM_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" rtk pnpm test:e2e` : ✅ 16/16 passés (21,3 s — `atelier.spec.ts` + `public.spec.ts` desktop & mobile)

### Compléments admin & finitions (27 novembre 2026 soir)
- `b4a3fb2` — `feat(admin,ui): câbler réglages marque, abonnés CSV, avis Google et micro-animations`
- `fbe8431` — `feat(admin): ajouter l'auto-complétion combobox sur les ingrédients des pizzas`

## Phase 3 — Audits & Sprint 100 % Nuxt (28 novembre 2026)

### Audits préalables (`docs/audits/`)
- `docs/audits/perf-a11y-2026-11.md` : audit Perf & Accessibilité réel (Chrome headless + build)
- `docs/audits/seo-geo-2026-11.md` : audit SEO/GEO, concurrence Montpellier, fact-checks pâte/gluten (FODMAPs), alcool (L3331-3/L3342-1/L3323-4 CSP) et trajets réels
- `docs/audits/grand-jeu-noel-brief.md` : analyse PR #88 + `carnet-clients` + conformité Google Business Profile (dissociation stricte avis/jeu) et droit FR (zéro tombola, zéro alcool)

### 3 Vagues exécutées en parallèle (worktrees isolés) et fusionnées dans `feat/design-prod`
- **Vague 1 (`lot/perf-a11y` → `80276f6`)** :
  - `posthog-js` en import dynamique post-hydratation + `<UApp>` isolé à l'admin + `/atelier/**` en `ssr: false` → **chunk d'entrée JS : `170,2 Ko → 64,4 Ko gz` (-62 %)**
  - Image héro responsive `<picture>` AVIF/WebP (`640w` = `14,3 Ko AVIF`, **-95 % sur mobile**)
  - Polices latines uniquement (`30 → 6 woff2` public) + exclusion `_maquette` → **précache SW : `1 089 Ko → 472 Ko` (-57 %)**
  - Contraste CTA « Appeler » `5,36:1` (`#945407`), `/mentions-legales` migré thème sombre `prod`, `WelcomeModal` passée en **bandeau non intrusif** par défaut + modale au clic avec piège/restauration de focus et accordéon valide, `aria-pressed` sur `/nous-trouver`, `Cache-Control` sur `reviews.get.ts`, ISR `60 s` Vercel + sitemap/robots bots IA
- **Vague 2 (`lot/seo-geo` → `25c7fbf`)** :
  - Suppression double canonical / canonicals FR en dur, fix critique `typicalWeek()` (`seo.ts`), boissons SSR (`v-show`) + mention alcool CSP, JSON-LD enrichi (`foundingDate: 2022`, `areaServed`, `VegetarianDiet`, PDM, non-duplication `[city].vue`)
  - `/llms.txt` enrichi complet + nouvelles pages GEO `/faq` (`FAQPage`), `/savoir-faire`, `/montpellier-et-alentours`, 3 villes différenciées, lien avis Google organique
  - 6 nouveaux tests unitaires (`test/unit/seo.test.ts`)
- **Vague 3 (`lot/jeu-noel` → `7673571`)** :
  - Module Grand Jeu de Noël 100 % natif Nuxt : tables Drizzle `contests` / `contest_entries` + migration `0002_clever_mordo.sql`, seed `noel-2026` (`2 → 20 déc. 2026`, 100 % gagnant par village, zéro alcool, zéro tombola)
  - Double opt-in Resend, consentement newsletter RGPD dissocié, anti-fraude email, tirage cryptographique Fisher-Yates, pages `/jeu/[slug]`, `/confirmer/[token]`, `/gain/[code]` (horloge temps réel anti-capture), `/reglement-jeu/[slug]`, écran caisse `/atelier/jeux`, `ContestBanner.vue` branché dans `default.vue`, pont avis Google 100 % dissocié
  - 16 nouveaux tests unitaires & intégration (`test/unit/contests.test.ts`)
- **Intégration & L8** :
  - Branchement `<SiteContestBanner />` dans `default.vue`, décalage au-dessus de `CallBar` mobile, dédoublonnage `id="rounded_hoven"` dans `LogoRounded.vue`
  - Parité PostHog restaurée (`directions_clicked` → `maps_clicked`)
  - Suppression des 2 fichiers orphelins Crema & Nero (`DecoText.ts`, `TonightPill.vue`) identifiés par `knip`
