# Mich Pizza — Benchmarks (Before vs After Astro Migration)

Baseline captured on branch `migration-astro/main` at commit `2a2ad44` (Nuxt 4.6.4, Node `22.23.5`, local server, 2027-01-02).

## Files in `.benchmarks/`

| File | Role |
| --- | --- |
| `baseline-nuxt-2a2ad44.json` | Full machine-readable Nuxt 4.6.4 baseline (build, LOC, endpoints, headers, network/JS/CSS/HTML/fonts/DOM, 320px overflow, 3-run mobile Lighthouse medians + raw runs + failed audits). |
| `nuxt-baseline-benchmark-2a2ad44.html` | Standalone visual report (open in any browser). |
| `bench-network.mjs` | Reusable Playwright HTTP/headers/asset-gzip/DOM/320px audit script. |
| `bench-lighthouse.mjs` | Reusable 3-run median mobile Lighthouse runner (`CHROME_PATH` configurable). |

## Before (Nuxt 4.6.4) vs Target (Astro `#95`)

| Metric | `/` (Nuxt) | `/la-carte` | `/nous-trouver` | `/pignan` | `/mentions-legales` | Astro target (`#95`) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Lighthouse Perf (median of 3) | **65** (65,65,86) | **85** (65,85,86) | **87** (87,88,87) | **88** (88,88,88) | **89** (89,67,89) | **100** (median of 3) |
| Lighthouse Accessibility | **100** | **100** | **100** | **100** | **100** | **100** |
| Lighthouse Best Practices | **100** | **100** | **100** | **100** | **100** | **100** |
| Lighthouse SEO (`MICH_SITE_LIVE=false`) | **66\*** | **66\*** | **66\*** | **66\*** | **58\*** | **100** (with `MICH_SITE_LIVE=true`) |
| FCP / LCP (mobile) | **5,592 ms** | **3,159 ms** | **3,006 ms** | **3,007 ms** | **2,862 ms** | **≤ 1,800 ms** |
| TBT (mobile) | **57 ms** | **58 ms** | **30 ms** | **37 ms** | **29 ms** | **≤ 50 ms** |
| CLS | **0.0032** | **0.0036** | **0.0014** | **0.0007** | **0.0008** | **≤ 0.02** |
| Speed Index | **5,592 ms** | **4,170 ms** | **4,509 ms** | **3,692 ms** | **3,938 ms** | lower is better |
| Client JS gzipped | **227.7 KB** (19 files) | **224.9 KB** (18) | **699.9 KB** (20, +475 KB OSM) | **227.7 KB** (19) | **226.2 KB** (19) | **≤ 30 KB** (≤ 10 KB static) |
| CSS gzipped | **39.0 KB** | **39.0 KB** | **49.2 KB** | **39.0 KB** | **39.0 KB** | slim, zero UI-kit bloat |
| HTML raw / gzip | 178.8 / 54.0 KB | 173.3 / 46.8 KB | 140.0 / 42.6 KB | 151.9 / 46.0 KB | 131.6 / 41.4 KB | smaller, zero SPA payload |
| Fonts (self-hosted) | 93.1 KB (4) | 108.5 KB (5) | 93.1 KB (4) | 93.1 KB (4) | 93.1 KB (4) | self-hosted, 0 external |
| Warm TTFB median | 46.0 ms | 46.5 ms | 26.6 ms | 36.1 ms | 25.6 ms | fast SSR / ISR |
| 320px overflow | OK | OK | OK | OK | OK | OK (0 overflow) |

Build & codebase baseline:
- `pnpm build`: **23.2s** (wall 24.5s), `.output` **30 MB** (`6.0 MB` public, `3.0 MB` `_nuxt`, `23 MB` server)
- Server boot: **863 ms**
- Unit tests (`pnpm test`): **30 files / 360 passed** in **3.06s**
- LOC: `12,664` public `app/` + `6,904` `atelier/` + `17,619` `server/` + `2,623` `shared/` (`248` files)

## Caveats & Defects Caught on Baseline

- **`MICH_SITE_LIVE=false`**: intentionally blocks indexing (`noindex, nofollow`, `/sitemap.xml` 404, `/llms.txt` `no-store`), which drops Lighthouse SEO from 100 to 66\*. Re-run the post-migration SEO gate with `MICH_SITE_LIVE=true`.
- **`/mentions-legales` SEO = 58**: missing `<meta name="description">` (real defect to fix in Astro).
- **Local HTML compression**: raw `node .output/server/index.mjs` serves uncompressed HTML (Lighthouse flags 86–117 KiB savings). Compare Astro behind matching compression (or Vercel Preview) for an apples-to-apples latency check.
- **`/nous-trouver` OSM iframe**: loads `340 KB` gzip `embed.js` + `135 KB` gzip blob worker immediately; replace with a click-to-load facade or static map + Directions link.
- **Native `libsql` tracing gap**: Nitro omitted `@libsql/darwin-arm64` from `.output/server/node_modules/@libsql/` (workaround locally: `NODE_PATH=node_modules/.pnpm/@libsql+darwin-arm64@0.5.29/node_modules`). Verify Astro/Vercel bundling in `#94`.

## Re-running After Astro Migration

```bash
# Node 22 matching .nvmrc
pnpm build
# Point BENCH_CMD / BENCH_OUT (or LH_OUT) to the Astro build server and new output filenames
BENCH_OUT=.benchmarks/after-astro-network.json node .benchmarks/bench-network.mjs
LH_OUT=.benchmarks/after-astro-lighthouse.json MICH_SITE_LIVE=true node .benchmarks/bench-lighthouse.mjs
```

Pass criteria from GitHub issue `#95`:
- Lighthouse mobile: **100** Accessibility, **100** Best Practices, **100** SEO (`MICH_SITE_LIVE=true`), **100** Performance (**median of 3 runs**).
- Deterministic budgets: **≤ 30 KB gzip** client JS per page (**≤ 10 KB gzip** on static editorial/legal routes with no active banner), **LCP ≤ 1,800 ms**, **TBT ≤ 50 ms**, **CLS ≤ 0.02**.
