# Coding Assertions

## Gates

| Command | When | Proves |
| --- | --- | --- |
| `pnpm lint` | before push, in CI | ESLint (flat config JS/TS/stylistic rules in `eslint.config.mjs`) passes |
| `pnpm typecheck` | before push, in CI | `astro check --tsconfig tsconfig.json` passes with zero TypeScript errors |
| `pnpm test` | before push, in CI | Vitest unit tests under `test/unit/` pass |
| `pnpm build` | before push, in CI | Astro 7 + Svelte 5 production build compiles cleanly (`@astrojs/node` locally, `@astrojs/vercel` when `VERCEL=1`) |
| `pnpm test:e2e` | before push, in CI | Playwright E2E suite passes against the production build (`dist/server/entry.mjs`) |
| `pnpm test:budgets` | before push, after UI/JS changes | Astro route JS gzip budgets pass (public routes with Bandeau <= 30 KB, static routes without Bandeau <= 10 KB) |
| `pnpm exec commitlint` | commit-msg hook, PR CI | Commit messages match `commitlint.config.js` conventional types |

## Prerequisites

- Install dependencies with `pnpm install` using Node >= 22 (see `package.json` `engines`).
- Pre-commit hook (`.husky/pre-commit`) runs `pnpm exec lint-staged --quiet` (`eslint --fix` on staged JS/TS/MJS files).
- Commit-msg hook (`.husky/commit-msg`) runs `pnpm exec commitlint --edit "$1"`; no pre-push hook is configured.
- `pnpm test:e2e` and `pnpm test:budgets` require a fresh local Node `pnpm build` first because they serve `dist/server/entry.mjs`.
- Content administration uses the single-token Bearer MCP server (`/mcp` with `MICH_MCP_TOKEN`) or `pnpm mich`; `/atelier` is removed and stays guarded with 404/`no-store`/`Disallow`.
