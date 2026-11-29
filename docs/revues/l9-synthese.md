# Synthèse revue croisée finale L9 — Claude Opus 5.5 (`medium`) & Grok 4.7 (`high`)

Date : 28 novembre 2026 — Branche `feat/design-prod`

## Verdicts initiaux
- **Claude Opus 5.5 (`medium`, Herdr Core)** (`docs/revues/l9-opus.md`) : **GO avec correctifs P0** (3 P0 sur le moteur du jeu ; SEO, A11y, ISR jugés sains).
- **Grok 4.7 (`high`, Grok CLI)** (`docs/revues/l9-grok.md`) : **GO avec correctifs P0** (converge sur les 3 mêmes P0 + ajoute Workbox cache sur routes à jeton et retrait prudent des liens avis Google des e-mails/écrans de lot).

## Correctifs appliqués avant ouverture de la PR vers `preprod`

| # | Sévérité | Source | Correctif appliqué |
|---|---|---|---|
| 1 | P0 | Opus + Grok | **Double opt-in anti-prefetch** : `GET /api/public/contests/confirm/[token]` passe en lecture seule (`previewContestConfirmation`), `app/pages/confirmer/[token].vue` affiche un bouton humain « Confirmer ma participation » qui déclenche `POST /api/public/contests/confirm/[token]` avec `UPDATE ... WHERE confirmed_at IS NULL RETURNING` avant tout `subscribeEmail`. |
| 2 | P0 | Opus + Grok | **Tirage atomique & garde de phase** : `drawAdminContest` refuse HTTP 409 tant que `getContestPhase !== 'ended'`, verrouille la transaction par `UPDATE contests SET status='drawn', drawn_at=? WHERE id=? AND drawn_at IS NULL RETURNING` ; bouton désactivé dans `app/pages/atelier/jeux.vue` avant clôture. |
| 3 | P0 | Opus + Grok | **Fiabilité e-mails Resend & confidentialité logs** : `participate.post.ts` renvoie 502 si Resend échoue en prod (`VERCEL`), `draw.post.ts` ne compte `emailsSent` que sur `delivered === true`, `mailer.ts` ne logge plus `mail.text` (jetons/codes) en prod, cooldown 10 min + catch `UNIQUE` dans `participateInContest`. |
| 4 | P1 | Grok | **Workbox PWA** : exclusion de `/(jeu|confirmer|gain|reglement-jeu)` du `runtimeCaching` navigations dans `nuxt.config.ts`. |
| 5 | P1 | Grok (prudent) | **Conformité avis Google GBP** : suppression complète de `GOOGLE_REVIEW_URL` des e-mails de jeu/gain et des pages `/confirmer` et `/gain` (zéro mélange avec un lot ; la collecte reste 100 % organique sur `ProdGoogleReviews`, le footer, `/faq` et le QR séparé au camion). |
| 6 | Légal | SIRENE INSEE | **SIRET & siège officiels** : remplacement de `SARL 10558442XD` par `Entrepreneur individuel — Jérémy Sestini`, SIRET `912 422 250 00015`, `6 rue des Micocouliers, 34750 Villeneuve-lès-Maguelone` (éditables dans `/atelier/reglages`, rendus dans `/mentions-legales` et `/reglement-jeu/[slug]`). |

## Checklist de bascule production (lundi–mardi, hors service)
1. **Sauvegarder Turso** (`turso db shell <db> .dump > backup-pre-0002.sql`) puis appliquer la migration `0002_clever_mordo.sql` avant d'ouvrir le trafic (évite toute course au démarrage à froid).
2. Vérifier les variables d'environnement Vercel Production (`TURSO_*`, `NUXT_RESEND_API_KEY` + domaine expéditeur vérifié, `BLOB_READ_WRITE_TOKEN`, `NUXT_GOOGLE_PLACES_*`, `NUXT_PUBLIC_POSTHOG_KEY`).
3. Avant le tirage du **21 décembre 2026** (P1 différé, non bloquant pour lundi) : ajouter `resend.batch.send` + colonne `prize_emailed_at` + bouton « renvoyer les échecs » si le volume dépasse ~50 gagnants.
