# Plan : reprendre le design du site de prod (Next) dans Nuxt

Préparé le 27 novembre 2026.

## Objectif

Le site public Nuxt doit avoir **le rendu du site en ligne** (`../sestini-pizza-2023`, Next.js, `main` au commit `32af19d`) tout en gardant ce que Nuxt apporte déjà :

- le contenu servi par l'atelier (`useSite()`, base Turso) au lieu des fichiers `lib/*.tsx` de Next ;
- l'atelier lui-même, l'impression, le MCP, l'i18n, PostHog et le SEO (`usePageSeo`).

Le design « Crema & Nero » est conservé sur la branche `design/crema-nero`, créée localement le 27/11/2026 depuis `main` (`2df9c9c`).

## Principes

1. **La référence, c'est le rendu en prod, pas le code React.** On compare des captures (desktop 1440 px, mobile 390 px) de chaque page, prod contre Nuxt.
2. **On porte l'interface, pas les données.** Tous les textes et listes viennent de `useSite()` ou des fichiers i18n. Aucun `lib/pizzas.tsx` recopié.
3. **De React à Vue, au cas par cas** : `useState` devient `ref`, `useEffect` devient `watch`, `onMounted` ou `useIntersectionObserver` de VueUse. `framer-motion` devient des transitions CSS et une directive d'apparition au scroll (reprendre `useReveal.ts` de `v0.2.0`).
4. **On n'importe pas de nouvelle dépendance** sans accord. `@vueuse/motion` uniquement si le CSS ne suffit pas.
5. **Petits commits conventionnels**, une PR vers `preprod`. Jamais en prod (cf. la mémoire « Bêta, pas de prod »).

## Inventaire (mesuré avec ast-grep et repomix)

| Bloc Next | Fichiers | Lignes | Cible Nuxt |
|---|---|---|---|
| Thème | `tailwind.config.js`, `app/globals.css`, `app/fonts.ts` | 222 | `app/assets/css/main.css` (`@theme`), `@nuxt/fonts` |
| Logos | `components/atoms/MainLogo`, `LogoMinify`, `LogoRounded`, `components/assets/rounded_logo.svg` | ~400 | `app/components/site/logo/*` |
| Icônes | `components/icons/*` (23 fichiers), `react-icons` | — | `@nuxt/icon` (déjà là avec Nuxt UI) ou SVG inline |
| Layout | `Header`, `Footer`, `TonightBanner`, `MobileCallBar`, `PhoneLink`, `SocialLinks`, `JsonLd` | ~650 | `app/layouts/default.vue` + `app/components/site/*` |
| Accueil | `app/page.tsx` et `(home-page-components)/*` : Presentation, Tonight, HowToOrder, WhySestini, GoogleReview, CTA, vidéo, modale | ~1 900 | `app/pages/index.vue` + `app/components/home/*` |
| La carte | `app/la-carte/page.tsx`, `LaCarteService.tsx` | — | `app/pages/la-carte.vue` (filtres Spéciales et Suppléments) |
| Nous trouver | `app/nous-trouver/page.tsx`, `DaySelectorService.tsx` | — | `app/pages/nous-trouver.vue` |
| Pages ville | `app/[city]/page.tsx`, `lib/seo.ts` | — | `app/pages/[city].vue` (nouveau) |
| Divers | `not-found`, `error`, `loading` | — | `app/error.vue` |

Hors champ : `app/(new-landings)/` et `app/new-*` (expériences non commitées ou abandonnées), `CARTES_OCR`, `exports-vistaprint-*`.

Compteurs ast-grep (app, components, hooks, lib) : 61 `useEffect`, 31 `motion.*`, 9 `useState`, 6 `Image`, 1 `useRouter`.

## Phases

### Phase 0 : préparation (≈ 1 h)

- [x] Branche de sauvegarde `design/crema-nero` (locale ; la pousser quand le réseau GitHub est accessible).
- [ ] Branche de travail `feat/design-prod` depuis `main`.
- [ ] Captures de référence du site en ligne (Playwright, desktop et mobile) : `/`, `/la-carte`, `/nous-trouver`, une page ville, la modale ouverte. Elles vont dans `public/_maquette/prod/` (non versionné).
- [ ] Vérifier que la carte en base (`sestini-admin-2027`) correspond à la carte en ligne (Tartufo seule, Pesto d'Inverno retirée). Sinon, c'est à Max de la corriger dans l'atelier, avec son accord.

### Phase 1 : fondations (≈ ½ jour)

- Couleurs, rayons, ombres et animations de `tailwind.config.js` traduits en `@theme` Tailwind 4. Garder les noms de Next pour que les classes se recopient telles quelles.
- Polices Inter, Cinzel, Cinzel Decorative et Manrope via `@nuxt/fonts`.
- Retirer Instrument Serif, Hanken Grotesk et les jetons crema/nero du site public.
- Atelier : `font-display` (20 occurrences) pointe vers la nouvelle police de titre. Vérifier que l'atelier reste lisible.
- Logos SVG portés en composants Vue.
- Icônes : correspondance `react-icons` vers `@nuxt/icon` (`MdDirections` devient `i-ic-baseline-directions`, etc.).

**Critère de fin** : une page vide avec en-tête et pied de page a les bonnes couleurs et polices.

### Phase 2 : layout commun (≈ ½ jour)

- En-tête (`MainNavigation`, sélecteur de thème s'il est visible en prod), pied de page, `TonightBanner`, barre d'appel mobile.
- Brancher sur `useSite()` et `useContact()`, garder les événements PostHog existants (`call_clicked`, `directions_clicked`).
- Messages de l'atelier : **décision Max**. Soit on garde le bandeau `SiteNotice`, soit on revient à la modale d'accueil de prod (723 lignes en React ; l'atelier `v0.2.0` savait l'alimenter).

**Critère de fin** : le layout correspond aux captures, sur desktop et sur mobile.

### Phase 3 : accueil (≈ ½ jour)

- Sections dans l'ordre de prod : héros avec logo, ce soir, comment commander, pourquoi Sestini, avis Google, appel à l'action, vidéo.
- Avis Google : reprendre la source de prod ou les avis saisis dans l'atelier (à vérifier).
- Animations : apparitions au scroll en CSS plus directive `v-reveal`.
- SEO de l'accueil : un seul H1, meta description de moins de 160 caractères (rattrapage, points 4 et 5).

### Phase 4 : la carte et Nous trouver (≈ ½ jour)

- La carte : rendu de prod, filtres Spéciales et Suppléments testés sur mobile (rattrapage, point 9), vocabulaire « Nos pizzas base tomate / crème fraîche / spéciales ».
- Nous trouver : sélecteur de jour de prod, liens d'itinéraire suivis.

Les phases 3 et 4 sont indépendantes : on peut les mener en parallèle une fois la phase 2 terminée.

### Phase 5 : pages par ville et SEO (≈ ¼ jour)

- `app/pages/[city].vue` à partir des lieux de l'atelier, avec un JSON-LD par lieu (`closes`, fourchette de prix des pizzas actives, logo 512 px).
- Sitemap et `llms.txt` à jour.
- Voir `docs/migration-depuis-next-2026-11.md`, points 1 et 2.

### Phase 6 : vérification (≈ ¼ jour)

- `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm test:e2e` (mettre à jour les tests e2e qui visaient Crema & Nero : bandeau, accueil unique).
- Page de revue côte à côte, prod contre Nuxt, desktop et mobile, sur le modèle de `public/_maquette/revue.html`.
- Revue guidée avec Max, puis PR vers `preprod`.

## Décisions à prendre avec Max

| Sujet | Options | Proposition |
|---|---|---|
| Messages de l'atelier | Bandeau actuel ou modale de prod | **Tranché (27/11) : modale de prod** |
| Fidélité des animations | Identiques (`@vueuse/motion`) ou approchées en CSS | CSS d'abord, et on compare |
| Thème sombre (`next-themes`) | Le garder ou non | Comme en prod |

## Risques

- **L'atelier change de police de titre** : vérifier ses pages après la phase 1.
- **Les tests e2e** qui visent l'ancien design vont casser. C'est attendu, on les met à jour en phase 6.
- **Données différentes** entre la prod (fichiers) et la base Turso. Les écarts relèvent du contenu, pas du code.
