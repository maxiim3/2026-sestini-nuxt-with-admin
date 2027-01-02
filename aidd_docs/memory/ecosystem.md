# Ecosystem

```mermaid
flowchart LR
  Human([Human])
  Agent([Agent])
  App([App])
  GitHub["GitHub · vcs.md"]
  Issues["GitHub Issues · backlog.md"]
  Vercel["Vercel & Blob · deployment.md"]
  Turso["Turso · database.md"]
  Resend["Resend · auth.md"]
  PostHog["PostHog"]
  Places["Google Places"]
  OVH["OVH DNS"]
  Figma["Figma · ui.md"]

  Agent -- cli --> GitHub
  Agent -- cli --> Issues
  Agent -- cli --> Vercel
  Agent -- mcp --> Figma
  Human -- "human only" --> Turso
  Human -- "human only" --> Resend
  Human -- "human only" --> PostHog
  Human -- "human only" --> OVH

  App -- http --> Turso
  App -- http --> Resend
  App -- http --> Vercel
  App -- http --> PostHog
  App -- http --> Places

  GitHub -- "push/PR" --> Vercel
```

## Services

- **GitHub & GitHub Issues**: code hosting, Actions CI, release-please, and issue tracking via `gh`.
- **Vercel & Vercel Blob**: hosting, branch previews, ISR, and public media storage (`NUXT_BLOB_TOKEN` / `BLOB_READ_WRITE_TOKEN`); falls back to local disk when unset.
- **Turso**: production libSQL database (`NUXT_DB_URL`, `NUXT_DB_AUTH_TOKEN`); falls back to `.data/mich.db` (or legacy `.data/sestini.db`) locally or `/tmp/mich.db` on Vercel.
- **Resend**: sends magic-link and notification emails (`NUXT_RESEND_API_KEY`, `NUXT_RESEND_FROM`); falls back to console and `devOutbox` when unset.
- **PostHog**: EU cookie-less audience analytics (`NUXT_PUBLIC_POSTHOG_KEY`) and admin/MCP stats (`NUXT_POSTHOG_PERSONAL_API_KEY`, `NUXT_POSTHOG_PROJECT_ID`); returns flagged demo data when unset or down.
- **Google Places**: optional reviews adapter (`server/services/reviews.ts`), shows reviews of 4 stars and more, cached 10 days per server instance; after a failure it keeps the previous reviews and waits 5 minutes before calling again. No call when "Avis clients" is off; no reviews section when the `googlePlaces` keys are unset or there is no review to show.
- **OVH**: DNS for `mich-pizza.fr` and `sestini-pizza.fr`.
- **Figma**: source of the print designs.
