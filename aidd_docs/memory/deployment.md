# Deployment

## Pipeline

- GitHub Actions (`.github/workflows/ci.yml`) runs on pull requests and pushes to `main` and `preprod`: `commitlint` (PRs), `quality` (`lint`, `typecheck`, `test`, `build`), then `e2e` (Playwright Chromium with trace upload on failure).
- Vercel deploys every branch as a preview URL and deploys `main` to production.

## Environments

- **Local**: `pnpm dev` with `.data/sestini.db` and in-memory `devOutbox` for magic links.
- **Preview**: Vercel per-branch deployments (`preprod` and feature branches).
  Les tests sur une preview restent en lecture seule : ne rien enregistrer dans l'admin, n'envoyer aucun e-mail.
- **Production**: Vercel from `main`, using Turso, Vercel Blob, Resend, and PostHog; public pages are cached by the CDN.

## Release

- `.github/workflows/release-please.yml` and `release-please-config.json` maintain a release PR on `main` updating `CHANGELOG.md` and `.release-please-manifest.json`.
- Merging the release PR tags the SemVer release; rollback uses Vercel deployment rollback or reverting the commit on `main`.

## Infrastructure

- Vercel hosts the Nitro server and static assets; configuration lives in `nuxt.config.ts` (`routeRules`, `nitro`).
- Go-live requires setting `MICH_SITE_LIVE=true` and `NUXT_SITE_URL` in Vercel followed by a full rebuild.

## Public page cache

- `server/utils/public-cache.ts` owns the whole policy (`docs/adr/0004-cache-des-pages-publiques.md`): 60 s fresh, 1 h maximum age, never past midnight Europe/Paris. It covers public pages, `/api/public/{site,seo,widget}` and `/llms.txt` with its `/en`, `/es`, `/it` versions (`no-store` until the site is live).
- Every publication (`publish()` in `server/services/operations.ts`) deletes the `site-public` cache tag. No variable, token or cron; it does nothing outside Vercel.
- A new public page must be added to `PAGES`; otherwise it is rendered on every visit.
- Errors, 404 included, are always `no-store` (`server/plugins/public-cache.ts`).
- Database down or silent for 5 s: public pages and data answer 503 `no-store` (log `[db] données publiques indisponibles`). Only public reads have this limit (`usePublicDb()`), not admin or MCP writes.
- Failed purge, after one retry: log `[cache] pages publiques non vidées`. Manual purge: Vercel dashboard, CDN > Caches > Purge, tag `site-public`.
- Data written straight to the database is not purged: it shows within 1 h.
- Check after a deployment: `curl -sI https://www.mich-pizza.fr/la-carte` twice gives `x-vercel-cache: MISS` then `HIT`; after a publication in the atelier, the next request is not `HIT` or `STALE` and shows the change.

## Monitoring

- Failed CI Playwright traces upload as GitHub Actions artifacts (`playwright-traces`).
- Production runtime logs live in Vercel (accessible via Vercel CLI or dashboard); audience metrics live in PostHog.
