# Deployment

## Pipeline

- GitHub Actions (`.github/workflows/ci.yml`) runs on pull requests and pushes to `main` and `preprod`: `commitlint` (PRs), `quality` (`lint`, `check:vue`, `typecheck`, `test`, `build`), then `e2e` (Playwright Chromium with trace upload on failure).
- Vercel deploys every branch as a preview URL and deploys `main` to production.

## Environments

- **Local**: `pnpm dev` with `.data/mich.db` (or legacy `.data/sestini.db` fallback) and in-memory `devOutbox` for magic links.
- **Preview**: Vercel per-branch deployments (`preprod` and feature branches).
  Les tests sur une preview restent en lecture seule : ne rien enregistrer dans l'admin, n'envoyer aucun e-mail.
- **Production**: Vercel from `main`, using Turso, Vercel Blob, Resend, and PostHog; public pages use ISR.

## Release

- `.github/workflows/release-please.yml` and `release-please-config.json` maintain a release PR on `main` updating `CHANGELOG.md` and `.release-please-manifest.json`.
- Merging the release PR tags the SemVer release; rollback uses Vercel deployment rollback or reverting the commit on `main`.

## Infrastructure

- Vercel hosts the Nitro server and static/ISR assets; configuration lives in `nuxt.config.ts` (`routeRules`, `nitro`).
- `sestini-pizza.fr` is served outside this repo, by a separate Next.js app on Vercel: a farewell page at `/`, and 308 redirects to `www.mich-pizza.fr` for deeper pages.

## Monitoring

- Failed CI Playwright traces upload as GitHub Actions artifacts (`playwright-traces`).
- Production runtime logs live in Vercel (accessible via Vercel CLI or dashboard); audience metrics live in PostHog.
