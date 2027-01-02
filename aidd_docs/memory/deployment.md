# Deployment

## Pipeline

- GitHub Actions (`.github/workflows/ci.yml`) runs on pull requests and pushes to `main` and `preprod`: `commitlint` (PRs), `quality` (`lint`, `typecheck`, `test`, `build`), then `e2e` (`build`, `test:e2e`, `test:budgets`, trace upload on failure).
- Vercel deploys every branch as a preview URL and deploys `main` to production.

## Cutover Checklist (Vercel)

- Switch Vercel **Framework Preset** from `Nuxt.js` to **`Astro`**.
- Set **`MICH_MCP_TOKEN`** on Vercel Preview and Production (without it, `/mcp` and `/api/agent/media` answer `503`).
- Confirm `DB_URL` / `DB_AUTH_TOKEN` (Turso) and `BLOB_READ_WRITE_TOKEN` (public Blob store).
- `readyDb()` applies `0004_drop_auth_tables` automatically on boot.

## Environments

- **Local**: `pnpm dev` (Astro) with `.data/mich.db` (or legacy `.data/sestini.db` fallback) and in-memory `outboxMailer`.
- **Preview**: Vercel per-branch deployments (`preprod` and feature branches); keep tests read-only.
- **Production**: Vercel from `main`, using Turso, Vercel Blob, Resend, and PostHog; public pages use 60s ISR.

## Release

- `.github/workflows/release-please.yml` and `release-please-config.json` maintain a release PR on `main` updating `CHANGELOG.md` and `.release-please-manifest.json`.
