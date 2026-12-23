# Backlog

- Tool: GitHub Issues (`maxiim3/2026-sestini-nuxt-with-admin`), reached via `gh` CLI (`docs/agents/issue-tracker.md`).
- Authority: GitHub Issues is the sole source of truth for issues and specs; PRs are not a triage surface.
- Relations: use GitHub native sub-issues (`--parent` / `--add-sub-issue`) and native blocking dependencies (`--blocked-by` / `--add-blocked-by`), falling back to `Part of #<n>` / `Blocked by: #<n>`.
- Definition of Done: post a closing explanation comment before running `gh issue close <number>`.

## Representation

| Artifact | Tool | Native representation |
| --- | --- | --- |
| Issue / Spec / Task | GitHub Issues | Issue with triage labels from `docs/agents/triage-labels.md` |
| Wayfinder map | GitHub Issues | Parent issue labelled `wayfinder:map` with `wayfinder:*` sub-issues |
| Architecture decision | Git repository | Numbered ADR markdown files under `docs/adr/` |

## Workflow

| Status | Meaning |
| --- | --- |
| `needs-triage` | Maintainer needs to evaluate the issue |
| `needs-info` | Waiting on reporter for missing details |
| `ready-for-agent` | Fully specified and ready for an autonomous agent |
| `ready-for-human` | Requires human implementation or decision |
| `wontfix` | Will not be actioned |
