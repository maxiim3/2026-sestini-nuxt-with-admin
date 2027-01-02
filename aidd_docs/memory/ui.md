# UI

Before designing or redesigning a public page, read [`docs/design-brief.md`](../../docs/design-brief.md).

## Rules

- Styling uses Tailwind CSS v4 tokens in `src/styles/global.css` (MUST keep `@import "tailwindcss" source("../");` and `:is(...):focus-visible` outside `@layer base`).
- `astro.config.mjs` keeps `build.inlineStylesheets: 'always'`.
- Self-hosted Fontsource fonts (`Inter Variable`, `Cinzel`, `Cinzel Decorative`, and `Fraunces Variable` for `/print/*` only).
- Static Astro components live in `src/components/ui/`, `src/components/pages/`, and `src/components/print/`; hydrated Svelte 5 islands live in `src/components/islands/` (`Bandeau`, `MenuFilter`, `FindUsSchedule`, `NewsletterForm`).
- Interactive `/nous-trouver` OpenStreetMap uses a click-to-load facade (zero eager iframe JS).
- All UI copy is translated in `i18n/locales/` (`fr`, `en`, `es`, `it`); `test/unit/locales.test.ts` ensures key parity.
- Banner dismissal persists under `mich:notice:<id>`.

## Routing

- Astro file-based routing under `src/pages/` (`fr` unprefixed, `en`, `es`, `it` localized slugs, 6 FR-only pages redirecting from `/{en,es,it}/*` via `301` preserving query strings in `server/utils/site-guard.ts`).
- `src/pages/404.astro` renders translated 404 pages without crashing.
- `/print/[modele]` renders `@page` print templates (`data-print-ready="1"` once fonts/fit complete).

## Accessibility

- Meet WCAG AA contrast and keyboard navigation; support `prefers-reduced-motion`, modal focus traps (`Bandeau.svelte`), and `inert` background handling.
- Focus rings: gold (`#e5b964`) on dark, brown (`#803920`) on cream.
- Newsletter form errors use `role="alert"`, `aria-describedby`, and `aria-invalid`; success uses `role="status"`.
- Zero horizontal overflow down to 320 px.
