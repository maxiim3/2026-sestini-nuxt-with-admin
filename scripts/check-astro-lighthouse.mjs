import { execFile, spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs'
import http from 'node:http'
import { promisify } from 'node:util'
import { gzipSync } from 'node:zlib'

const execFileAsync = promisify(execFile)

const ASTRO_PORT = Number(process.env.LH_ASTRO_PORT || 3486)
const PROXY_PORT = Number(process.env.LH_PROXY_PORT || 3487)
const USE_GZIP = process.env.LH_NO_GZIP !== '1'
const BASE_URL = USE_GZIP ? `http://127.0.0.1:${PROXY_PORT}` : `http://127.0.0.1:${ASTRO_PORT}`
const DB_DIR = '.data/lh-astro'
const OUT_DIR = '.data/lh-astro-reports'
const CHROME = process.env.CHROMIUM_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const ROUTES = (process.env.LH_ROUTES || '/,/la-carte,/nous-trouver,/mentions-legales').split(',')
const RUNS = Number(process.env.LH_RUNS || 3)

async function waitForServer(url, timeoutMs = 15_000) {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url)
      if (res.status < 500) return
    }
    catch {
      // server not ready yet
    }
    await new Promise(r => setTimeout(r, 200))
  }
  throw new Error(`Server did not respond on ${url}`)
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

function createGzipProxy(targetPort) {
  return http.createServer((req, res) => {
    const proxyReq = http.request(
      {
        hostname: '127.0.0.1',
        port: targetPort,
        path: req.url,
        method: req.method,
        headers: {
          ...req.headers,
          'host': `127.0.0.1:${PROXY_PORT}`,
          'accept-encoding': 'identity',
        },
      },
      (proxyRes) => {
        const chunks = []
        proxyRes.on('data', chunk => chunks.push(chunk))
        proxyRes.on('end', () => {
          const body = Buffer.concat(chunks)
          const headers = { ...proxyRes.headers }
          delete headers['transfer-encoding']
          delete headers['content-length']
          const ct = String(headers['content-type'] || '')
          const compressible = /text\/|javascript|json|svg|xml/.test(ct)
          const acceptsGzip = String(req.headers['accept-encoding'] || '').includes('gzip')
          if (compressible && acceptsGzip && !headers['content-encoding'] && body.length > 512) {
            const gz = gzipSync(body)
            headers['content-encoding'] = 'gzip'
            headers['content-length'] = String(gz.length)
            headers.vary = 'Accept-Encoding'
            res.writeHead(proxyRes.statusCode || 200, headers)
            res.end(gz)
          }
          else {
            headers['content-length'] = String(body.length)
            res.writeHead(proxyRes.statusCode || 200, headers)
            res.end(body)
          }
        })
      },
    )
    proxyReq.on('error', (err) => {
      res.writeHead(502)
      res.end(String(err))
    })
    req.pipe(proxyReq)
  })
}

rmSync(DB_DIR, { recursive: true, force: true })
rmSync(OUT_DIR, { recursive: true, force: true })
mkdirSync(DB_DIR, { recursive: true })
mkdirSync(OUT_DIR, { recursive: true })

const server = spawn('node', ['./dist/server/entry.mjs'], {
  env: {
    ...process.env,
    HOST: '127.0.0.1',
    PORT: String(ASTRO_PORT),
    DB_URL: `file:${DB_DIR}/mich.db`,
    SITE_URL: BASE_URL,
    MICH_SITE_LIVE: 'true',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
})
server.stderr.on('data', chunk => process.stderr.write(`[astro] ${chunk}`))

const proxy = USE_GZIP ? createGzipProxy(ASTRO_PORT) : null
if (proxy) await new Promise(resolve => proxy.listen(PROXY_PORT, '127.0.0.1', resolve))

const summary = []
try {
  await waitForServer(`${BASE_URL}/`)
  console.log(`\nRunning Lighthouse (${RUNS} runs/route, gzip=${USE_GZIP}, chrome=${existsSync(CHROME) ? CHROME : 'auto'})...`)

  for (const route of ROUTES) {
    const runs = []
    for (let i = 1; i <= RUNS; i++) {
      const slug = route === '/' ? 'home' : route.slice(1).replace(/\//g, '_')
      const outPath = `${OUT_DIR}/${slug}-${i}.json`
      await execFileAsync(
        'npx',
        [
          '--yes',
          'lighthouse',
          `${BASE_URL}${route}`,
          '--output=json',
          `--output-path=${outPath}`,
          '--quiet',
          '--chrome-flags=--headless=new --no-sandbox --disable-dev-shm-usage',
          '--only-categories=performance,accessibility,best-practices,seo',
        ],
        {
          env: {
            ...process.env,
            CHROME_PATH: CHROME,
          },
          timeout: 180_000,
        },
      )
      const json = JSON.parse(readFileSync(outPath, 'utf8'))
      const cats = json.categories
      const audits = json.audits
      const failedAudits = Object.values(audits)
        .filter(a => a.score !== null && a.score < 1 && ['error', 'warning', 'binary', 'numeric'].includes(a.scoreDisplayMode))
        .filter(a => (a.score ?? 1) < 0.9)
        .map(a => `${a.id}:${a.displayValue ?? a.score}`)
      runs.push({
        perf: Math.round((cats.performance?.score ?? 0) * 100),
        a11y: Math.round((cats.accessibility?.score ?? 0) * 100),
        bp: Math.round((cats['best-practices']?.score ?? 0) * 100),
        seo: Math.round((cats.seo?.score ?? 0) * 100),
        lcp: Math.round(audits['largest-contentful-paint']?.numericValue ?? 0),
        fcp: Math.round(audits['first-contentful-paint']?.numericValue ?? 0),
        tbt: Math.round(audits['total-blocking-time']?.numericValue ?? 0),
        cls: Number((audits['cumulative-layout-shift']?.numericValue ?? 0).toFixed(4)),
        si: Math.round(audits['speed-index']?.numericValue ?? 0),
        failedAudits,
      })
    }

    const row = {
      route,
      perf: median(runs.map(r => r.perf)),
      perfRuns: runs.map(r => r.perf),
      a11y: median(runs.map(r => r.a11y)),
      bp: median(runs.map(r => r.bp)),
      seo: median(runs.map(r => r.seo)),
      lcp: Math.round(median(runs.map(r => r.lcp))),
      fcp: Math.round(median(runs.map(r => r.fcp))),
      tbt: Math.round(median(runs.map(r => r.tbt))),
      cls: Number(median(runs.map(r => r.cls)).toFixed(4)),
      si: Math.round(median(runs.map(r => r.si))),
      sampleFailed: runs[0]?.failedAudits ?? [],
    }
    summary.push(row)
    console.log(
      `${route.padEnd(20)} Perf=${row.perf} (${row.perfRuns.join(',')}) A11y=${row.a11y} BP=${row.bp} SEO=${row.seo} | FCP=${row.fcp}ms LCP=${row.lcp}ms TBT=${row.tbt}ms CLS=${row.cls} SI=${row.si}ms`,
    )
    if (row.sampleFailed.length) {
      console.log(`   failed sample: ${row.sampleFailed.slice(0, 8).join(', ')}`)
    }
  }
}
finally {
  proxy?.close()
  server.kill('SIGTERM')
}

const ok = summary.every(r =>
  r.perf === 100 && r.a11y === 100 && r.bp === 100 && r.seo === 100
  && r.lcp <= 1800 && r.tbt <= 50 && r.cls <= 0.02,
)
if (!ok) {
  console.error('\nLighthouse target check has MISS(es) — inspect above.')
  process.exitCode = 1
}
else {
  console.log('\nAll Lighthouse targets PASSED (100/100/100/100, LCP<=1800, TBT<=50, CLS<=0.02)!')
}
