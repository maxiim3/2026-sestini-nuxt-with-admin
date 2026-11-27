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
