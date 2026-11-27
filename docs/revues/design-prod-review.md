# Revue croisée — portage design prod Sestini (Claude Opus, effort medium)

Run source : `/Users/maxi/.agents/runs/20261127-184349-design-prod-review-sonnet-2653`
Commit base comparé : `73500ca` → working tree après Vagues 1–3 (`4fc5647` + correctif sitemap/E2E)

## TL;DR
1. **Faux avis Google** (`server/services/reviews.ts`, `server/api/public/reviews.get.ts`) : 3 avis fictifs (« Camille R. »…) s'affichent dès que la clé API manque ou timeout, et sont mis en cache 10 jours. Risque légal (pratique commerciale trompeuse). **Décision** : renvoyer `reviews: []` sans fallback inventé et n'utiliser le cache que pour les réponses Google réelles.
2. **Pages villes fragiles** (`shared/domain/city.ts`) : calculées sur les 14 jours du snapshot au lieu de la semaine type / des emplacements en base — pendant une fermeture exceptionnelle, `/pignan` passerait en 404. **Décision** : dériver les pages villes de la semaine type (`schedule.seasons` défaut + `locations` en BDD) ou toujours inclure les emplacements actifs en BDD même pendant une exception de fermeture.
3. **Régression i18n et URLs traduites** (`app/pages/la-carte.vue`, `app/pages/[city].vue`, `app/components/site/WelcomeModal.vue`) : chemins `es`/`it` modifiés (`/es/carta` -> `/es/la-carta`, `/it/menu` -> `/it/il-menu`), pages villes exposées sous `/en/pignan` etc., et propriétés `call_clicked` incohérentes (`placement` vs `source`).

## Plan de corrections retenues
1. `server/services/reviews.ts` & `server/api/public/reviews.get.ts` & `test/unit/reviews.test.ts` : supprimer les avis fictifs (`reviews: []` en dégradé, ne cacher que `source === 'google'`).
2. `shared/domain/city.ts` & `server/services/catalog.ts` & `server/services/seo.ts` : ajouter `typicalWeek` / `schedule` ou conserver tous les jours hors-exception + fallback sur `snap.locations` pour ne jamais renvoyer 404 sur `/pignan` pendant une fermeture.
3. `app/pages/la-carte.vue` + `app/pages/[city].vue` + `app/components/site/CallBar.vue` + `app/components/site/WelcomeModal.vue` + `app/components/site/ProdActionButton.vue` :
   - Restaurer les chemins i18n originaux sur `la-carte.vue` (`es: '/carta'`, `it: '/menu'`).
   - Restreindre `[city].vue` à `fr` (`defineI18nRoute({ locales: ['fr'] })`).
   - Harmoniser PostHog `call_clicked` avec `data-track-source` (en plus de `placement`), ajouter `inert` sur `CallBar` masquée, focus initial + `tr()` dans `WelcomeModal`, et rendre les `modal.ctas` s'ils existent sur un message programmé.
