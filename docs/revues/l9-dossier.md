# Dossier de revue croisée finale L9 — `feat/design-prod` vs `origin/main`

Date : 28 novembre 2026
Dépôt : `/Users/maxi/Dev/sestini/2026-sestini-nuxt-with-admin`
Branche à relire : `feat/design-prod` (`08e06e0`) par rapport à `origin/main` (`2df9c9c`)
Objectif : bascule en production sur `sestini-pizza.fr` prévue lundi 30 nov. / mardi 1er déc. 2026 (fermeture hebdomadaire), avec ouverture du Grand Jeu de Noël le 2 déc. 2026.

## Périmètre des changements récents (3 vagues + intégration L8)

1. **Vague 1 — Performance & Accessibilité** (`80276f6`) :
   - `nuxt.config.ts`, `app/plugins/posthog.client.ts`, `app/app.vue`, `app/layouts/admin.vue`, `app/assets/css/main.css`
   - `app/components/home/ProdHero.vue`, `app/components/site/{ProdActionButton,TonightBanner,CallBar,WelcomeModal}.vue`, `app/pages/{nous-trouver,mentions-legales}.vue`, `server/api/public/reviews.get.ts`
2. **Vague 2 — SEO P0 & GEO** (`25c7fbf`) :
   - `app/composables/usePageSeo.ts`, `server/services/seo.ts`, `server/routes/llms.txt.get.ts`, `server/api/__sitemap__/urls.ts`, `shared/domain/{city,faq}.ts`
   - `app/pages/{la-carte,[city],faq,savoir-faire,montpellier-et-alentours}.vue`, `app/components/site/SiteFooter.vue`, `app/components/home/ProdGoogleReviews.vue`
3. **Vague 3 — Grand Jeu de Noël 100 % natif Nuxt** (`7673571`) :
   - `server/database/{schema.ts,seed.ts,migrations/0002_clever_mordo.sql}`, `shared/domain/contest.ts`, `server/services/contests.ts`
   - `server/api/public/contests/**`, `server/api/admin/contests/**`
   - `app/pages/jeu/[slug].vue`, `app/pages/confirmer/[token].vue`, `app/pages/gain/[code].vue`, `app/pages/reglement-jeu/[slug].vue`, `app/pages/atelier/jeux.vue`, `app/components/site/ContestBanner.vue`
4. **Intégration L8** (`08e06e0`) :
   - `app/layouts/default.vue`, parité PostHog `maps_clicked`, suppression code mort Crema & Nero.

## Ce qu'on attend de toi (lecture seule, 450 mots max)

Concentre-toi sur les **vrais risques de mise en production lundi** (ne répète pas ce que ESLint/TypeScript vérifient déjà) :
1. **Top 5 problèmes les plus graves** (sécurité/auth/injection/RGPD/conformité Google avis/race conditions DB/migrations Turso/ISR fuite de session/SEO cassé/accessibilité bloquante), chacun avec **fichier exact + ligne + correction concrète**.
2. **Angles morts / risques bascule prod** (migration Drizzle `0002` sur Turso existant, SSR vs `ssr: false` sur `/atelier/**`, caching Vercel ISR, e-mails Resend, double opt-in, mobile UX).
3. **Verdict clair** : `GO PR preprod`, `GO avec correctifs P0`, ou `NO-GO` — avec la liste exacte des seuls correctifs vraiment indispensables avant ouverture de la PR vers `preprod`.
