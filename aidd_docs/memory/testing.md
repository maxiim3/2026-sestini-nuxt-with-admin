# Testing

## Layers

| Change | Test |
| --- | --- |
| Pure domain, schemas, operations, SEO, backup, print logic | Vitest unit test in `test/unit/`, run with `pnpm test` |
| Public pages, intro/modal flows, mobile layout, Atelier login/CRUD, unsaved-changes guard, accessibility | Playwright E2E test in `test/e2e/`, run with `pnpm build && pnpm test:e2e` |

## Conventions

- A public page or component that adds a call or directions link hides it with `useClosure()`; add new public pages to the list in `test/e2e/closure.spec.ts`.
- Unit tests run in Node (`vitest.config.ts`) and test real domain functions and SQLite/libSQL operations without mocking core domain logic.
- `testMail()` (`test/unit/helpers/mail.ts`) gives services an in-memory outbox and can simulate a failed send; read tokens from the received link. `test/unit/magic-link.test.ts` pins the login e-mail to the character: change it only on purpose.
- External reads are tested with a fake reader and a controlled clock (`test/unit/reviews.test.ts`, `analytics.test.ts`); never call Google or PostHog.
- Place unit tests in `test/unit/*.test.ts` and browser specs in `test/e2e/*.spec.ts`.
- Narrowest run: `pnpm exec vitest run test/unit/<file>.test.ts` or `pnpm exec playwright test test/e2e/<file>.spec.ts`.
- Focus, noms des commandes et débordement à 320 px : `test/e2e/accessibility.spec.ts` ; y ajouter tout nouvel écran de l'atelier.
- One database serves a whole e2e run, retries included: a test that creates data gives it a unique slug.

## Browser QA

- Entry: `pnpm build && pnpm test:e2e` starts `.output/server/index.mjs` on `http://localhost:3456` (overridable with `E2E_PORT`).
- Auth: E2E sets `NUXT_E2E_OUTBOX=1` so magic links appear in `/api/auth/dev-outbox` without sending real emails.
- State: `playwright.config.ts` wipes `.data/e2e` before each run and boots against a fresh `file:.data/e2e/sestini.db` seeded automatically.
