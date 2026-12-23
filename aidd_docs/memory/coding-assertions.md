# Coding Assertions

## Gates

| Command | When | Proves |
| --- | --- | --- |
| `pnpm lint` | before push, in CI | ESLint (Nuxt + stylistic rules in `eslint.config.mjs`) passes |
| `pnpm typecheck` | before push, in CI | `nuxt typecheck` (`vue-tsc`) passes with zero TypeScript errors |
| `pnpm test` | before push, in CI | Vitest unit tests under `test/unit/` pass |
| `pnpm build` | before push, in CI | Nitro + Nuxt production bundle compiles cleanly |
| `pnpm test:e2e` | before push, in CI | Playwright desktop and mobile E2E suites pass against production build |
| `pnpm check:vue` | before push, in CI | No `console.log`, no direct `posthog.capture` (use `data-track`) |
| `pnpm exec commitlint` | commit-msg hook, PR CI | Commit messages match `commitlint.config.js` conventional types |

## Prerequisites

- Install dependencies with `pnpm install` (runs `nuxt prepare` via `postinstall`) and use the Node version in `.nvmrc`.
- Pre-commit hook (`.husky/pre-commit`) runs `pnpm exec lint-staged --quiet` (`eslint --fix` on staged JS/TS/MJS/Vue files).
- Commit-msg hook (`.husky/commit-msg`) runs `pnpm exec commitlint --edit "$1"`; no pre-push hook is configured.
- `pnpm test:e2e` requires a fresh `pnpm build` first because `playwright.config.ts` serves `.output/server/index.mjs`.
