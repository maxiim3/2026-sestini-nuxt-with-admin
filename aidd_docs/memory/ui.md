# UI

Before designing or redesigning a public page, read [`docs/design-brief.md`](../../docs/design-brief.md): the owner's vision, the visitor's questions and the outline to get approved before any mockup.

## Rules

- Styling uses Tailwind CSS tokens in `app/assets/css/main.css` (`coconut`, `woodsmoke`, `spice`, `prod-*` for public; `charbon`, `farine`, `braise`, `tomate` for Atelier) and Nuxt UI (`app/app.config.ts`) for `/atelier`.
- Self-hosted Fontsource fonts (`Inter Variable`, `Cinzel`, `Cinzel Decorative`) replace external font CDNs.
- Reuse shared wrappers in `app/components/site/` (`ProdActionButton`, `ProdSectionTitle`, `TonightBanner`, `WelcomeModal`) and `app/components/admin/` (`AdminPage`, `Confirm`, `MediaPicker`, `TranslationsField`, `PublishBar`).
- Track analytics declaratively with `data-track` attributes instead of calling `posthog.capture` directly (`scripts/check-vue-rules.mjs`).
- Validate user inputs with Zod schemas (`shared/schemas.ts`) and keep all UI copy translated in `i18n/` (`fr`, `en`, `es`, `it`); `test/unit/locales.test.ts` checks that the four files share the same keys.
- Atelier : tout écran où une saisie peut se perdre la déclare avec `useUnsavedForm(open, () => form)` (panneau, dont le `v-model:open` prend la valeur rendue pour alerter aussi à la fermeture) ou `useUnsavedChanges(() => dirty)` (page) ; `app/layouts/admin.vue` porte la seule alerte de sortie. `AdminPage` affiche le nombre de brouillons : sur téléphone, garder un libellé court pour l'action de l'en-tête.
- Jours, heures et état de fermeture publics : `useSchedule()` les donne dans la langue courante. Les libellés `title`, `label` et `dayName` de `/api/public/site` restent en français.

## Routing

- File-based Nuxt routing under `app/pages/` with `@nuxtjs/i18n` (`prefix_except_default`, default `fr`, localized slugs via page meta).
- Page en français seulement : `definePageMeta({ i18n: { locales: ['fr'] } })`, car `customRoutes: 'meta'` ignore `defineI18nRoute`. Les anciennes copies `/en`, `/es`, `/it` redirigent via `FRENCH_ONLY_PAGES` dans `nuxt.config.ts`.
- Lien interne venu des données ou d'une prop : `useLocalizedHref()`, car `localePath()` rend une chaîne vide pour une page en français seulement.
- `app/error.vue` (404, 500) est autonome : pas de gabarit ni de `useSite()`, qui peuvent être la cause de l'erreur.
- `/atelier/**` routes are protected by `app/middleware/admin.ts` and rendered client-only (`ssr: false`); `/print/[modele]` serves `@page` print templates.

## Print (flyers, posters, visit cards)

- Start from the Figma page [02 · Print — Saisons 2026](https://www.figma.com/design/nXMW6717QyRpaDVJzkUBIS/?node-id=2309-1638); the `/print/*` templates predate the Mich Pizza brand and are off-brand.
- Decode every QR code on the exported file before delivery: it must open `https://www.mich-pizza.fr` (older Figma designs carry a `sestini-pizza.fr` code).

## Accessibility

- Meet WCAG AA contrast and keyboard navigation; support `prefers-reduced-motion`, modal focus traps (`WelcomeModal`, `IntroRebrand.client.vue`), and `inert` background handling.
- Contour de focus : or par défaut, brun sous `.bg-prod-primary` ou `.on-cream` (`--focus-ring` dans `main.css`) ; un bloc sombre posé sur la crème remet `--focus-ring` à l'or. L'atelier a sa règle `.atelier`. Ne pas retirer `outline` sans remplaçant.
- Messages de formulaire : erreur en `role="alert"`, reliée au champ par `aria-describedby` et `aria-invalid` ; réussite dans un `role="status"` toujours présent.
- Commande sans texte ou répétée dans une liste : `aria-label` avec le nom de l'élément visé. Si l'action la fait disparaître, déplacer le focus.
- Liens publics : 24 px de haut au moins (`inline-flex min-h-6 items-center`).

## See a change

- Run `pnpm dev` and inspect `http://localhost:3000` (public) or `http://localhost:3000/atelier` (admin).
