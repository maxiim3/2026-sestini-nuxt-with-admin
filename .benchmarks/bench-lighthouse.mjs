import { spawn } from 'node:child_process'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const PORT = Number(process.env.LH_PORT || 3498)
const BASE = process.env.LH_BASE_URL || `http://localhost:${PORT}`
const CHROME_PATH = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const ROUTES = ['/', '/la-carte', '/nous-trouver', '/pignan', '/mentions-legales']
const RUNS = Number(process.env.LH_RUNS || 3)
const OUT_FILE = resolve(process.env.LH_OUT || '.benchmarks/after-lighthouse.json')
const SERVER_ENTRY = process.env.LH_ENTRY || '.output/server/index.mjs'

const median = (arr) => {
  const s = [...arr].sort((a, b) => a - b)
  const mid = Math.floor(s.length / 2)
  return s.length % 2 ? s[mid] : Math.round(((s[mid - 1] + s[mid]) / 2) * 1000) / 1000
}

async function waitForServer(url, timeoutMs = 20000) {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(url)
      if (r.ok || r.status < 500) return
    }
    catch {
      // Server not ready yet
    }
    await new Promise(r => setTimeout(r, 200))
  }
  throw new Error(`Server did not boot within ${timeoutMs}ms`)
}

function runCmd(cmd, args, env) {
  return new Promise((res, rej) => {
    const p = spawn(cmd, args, { env, stdio: ['ignore', 'pipe', 'pipe'] })
    let out = ''
    let err = ''
    p.stdout.on('data', (d) => {
      out += d.toString()
    })
    p.stderr.on('data', (d) => {
      err += d.toString()
    })
    p.on('close', (code) => {
      if (code === 0) res({ out, err })
      else rej(new Error(`Exit ${code}: ${err.slice(-600)}`))
    })
  })
}

async function main() {
  const dbDir = resolve('.data/bench-lh')
  const tmpDir = join(tmpdir(), `mich-lh-${Date.now()}`)
  const externalServer = Boolean(process.env.LH_BASE_URL)
  let server

  await mkdir(tmpDir, { recursive: true })
  if (!externalServer) {
    await rm(dbDir, { recursive: true, force: true })
    await mkdir(dbDir, { recursive: true })
    server = spawn(process.execPath, [SERVER_ENTRY], {
      env: {
        ...process.env,
        PORT: String(PORT),
        NUXT_DB_URL: process.env.NUXT_DB_URL || 'file:.data/bench-lh/mich.db',
        DB_URL: process.env.DB_URL || 'file:.data/bench-lh/mich.db',
        NUXT_SESSION_PASSWORD: 'bench-session-password-at-least-32-chars',
        MICH_SITE_LIVE: process.env.MICH_SITE_LIVE || 'false',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    })
  }

  const summary = {
    meta: {
      capturedAt: new Date().toISOString(),
      baseUrl: BASE,
      michSiteLive: process.env.MICH_SITE_LIVE || 'false',
      preset: 'mobile (Lighthouse default)',
      runsPerRoute: RUNS,
    },
    routes: {},
  }

  try {
    await waitForServer(`${BASE}/api/public/site`)

    for (const route of ROUTES) {
      const slug = route === '/' ? 'home' : route.slice(1).replaceAll('/', '_')
      const runs = []
      const failedAuditsSample = {}

      for (let i = 1; i <= RUNS; i++) {
        const outPath = join(tmpDir, `${slug}-${i}.json`)
        await runCmd('npx', [
          '--yes',
          'lighthouse',
          `${BASE}${route}`,
          '--output=json',
          `--output-path=${outPath}`,
          '--quiet',
          '--only-categories=performance,accessibility,best-practices,seo',
          '--chrome-flags=--headless=new --no-sandbox --disable-dev-shm-usage',
        ], { ...process.env, CHROME_PATH })

        const report = JSON.parse(await readFile(outPath, 'utf8'))
        const cats = report.categories
        const a = report.audits
        runs.push({
          performance: Math.round((cats.performance.score ?? 0) * 100),
          accessibility: Math.round((cats.accessibility.score ?? 0) * 100),
          bestPractices: Math.round((cats['best-practices'].score ?? 0) * 100),
          seo: Math.round((cats.seo.score ?? 0) * 100),
          fcpMs: Math.round(a['first-contentful-paint']?.numericValue ?? 0),
          lcpMs: Math.round(a['largest-contentful-paint']?.numericValue ?? 0),
          tbtMs: Math.round(a['total-blocking-time']?.numericValue ?? 0),
          cls: Math.round((a['cumulative-layout-shift']?.numericValue ?? 0) * 10000) / 10000,
          siMs: Math.round(a['speed-index']?.numericValue ?? 0),
          ttfbMs: Math.round(a['server-response-time']?.numericValue ?? 0),
          totalByteWeight: Math.round(a['total-byte-weight']?.numericValue ?? 0),
        })

        if (i === 1) {
          for (const catKey of ['performance', 'accessibility', 'best-practices', 'seo']) {
            const fails = cats[catKey].auditRefs
              .map(r => a[r.id])
              .filter(item => item && item.score !== null && item.score < 1 && item.scoreDisplayMode !== 'informative' && item.scoreDisplayMode !== 'notApplicable' && item.scoreDisplayMode !== 'manual')
              .map(item => ({ id: item.id, score: item.score, title: item.title, displayValue: item.displayValue || null }))
            if (fails.length) failedAuditsSample[catKey] = fails.slice(0, 10)
          }
        }
        console.log(`${route} run ${i}/${RUNS}: P=${runs.at(-1).performance} A=${runs.at(-1).accessibility} BP=${runs.at(-1).bestPractices} SEO=${runs.at(-1).seo} LCP=${runs.at(-1).lcpMs}ms TBT=${runs.at(-1).tbtMs}ms CLS=${runs.at(-1).cls}`)
      }

      summary.routes[route] = {
        median: {
          performance: median(runs.map(r => r.performance)),
          accessibility: median(runs.map(r => r.accessibility)),
          bestPractices: median(runs.map(r => r.bestPractices)),
          seo: median(runs.map(r => r.seo)),
          fcpMs: median(runs.map(r => r.fcpMs)),
          lcpMs: median(runs.map(r => r.lcpMs)),
          tbtMs: median(runs.map(r => r.tbtMs)),
          cls: median(runs.map(r => r.cls)),
          siMs: median(runs.map(r => r.siMs)),
          ttfbMs: median(runs.map(r => r.ttfbMs)),
          totalByteWeight: median(runs.map(r => r.totalByteWeight)),
        },
        runs,
        failedAuditsSample,
      }
    }

    await mkdir(resolve('.benchmarks'), { recursive: true })
    await writeFile(OUT_FILE, JSON.stringify(summary, null, 2))
    console.log(`Saved Lighthouse baseline to ${OUT_FILE}`)
  }
  finally {
    if (server) {
      server.kill('SIGTERM')
      await new Promise(r => setTimeout(r, 300))
      await rm(dbDir, { recursive: true, force: true })
    }
    await rm(tmpDir, { recursive: true, force: true })
  }
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
