# VCS

## Platform

- Platform: GitHub (`maxiim3/2026-sestini-nuxt-with-admin`), accessed by agents via `gh` CLI.

## Branches

- `main` holds production, `preprod` receives pre-production integration, and feature work uses `feat/*`, `fix/*`, and `chore/*`.

## Commits

- Conventional Commits enforced by `commitlint.config.js` with descriptions in French.
- Adds custom `content` type alongside `feat`, `fix`, `perf`, `refactor`, `docs`, `test`, `build`, `ci`, `chore`, `style`, `revert`.
- Relaxes `subject-case`, `body-max-line-length`, and `footer-max-line-length`.

## Pull requests

- Feature branches open pull requests against `preprod`; `preprod` merges into `main` for release.
- Always merge rather than rebase; release-please opens version release PRs on `main`.

## Agent may

- AI should auto commit: never without explicit user confirmation.
- Confirm with the user before committing, pushing, opening pull requests, or merging.
- `.claude/hooks/block-dangerous-git.sh` makes the user confirm each risky git command (`git push`, hard reset, forced clean or branch deletion): run it and let the prompt decide, never word a command to avoid it.
