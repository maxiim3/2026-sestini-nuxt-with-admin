import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, rmSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { createClient } from '@libsql/client'
import { chromium } from '@playwright/test'

const PORT = Number(process.env.BUDGET_PORT || 3476)
const BASE_URL = `http://127.0.0.1:${PORT}`
const DB_DIR = '.data/budget-astro'
const DB_URL = `file:${DB_DIR}/mich.db`
const CHROME = process.env.CHROMIUM_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

const ALL_ROUTES = ['/', '/la-carte', '/nous-trouver', '/en', '/en/menu']
const STATIC_ROUTES = ['/mentions-legales', '/pignan', '/faq', '/savoir-faire', '/montpellier-et-alentours']

const MAX_PUBLIC_GZIP = 30 * 1024
const MAX_STATIC_GZIP = 10 * 1024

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
  throw new Error(`Server did not respond on ${url} within ${timeoutMs}ms`)
}

async function measureRoutes(browser, routes) {
  const results = []
  for (const path of routes) {
    const context = await browser.newContext()
    const page = await context.newPage()
    const jsAssets = []
    let htmlRaw = 0
    let htmlGzip = 0
    page.on('response', async (response) => {
      try {
        const url = response.url()
        if (!url.startsWith(BASE_URL)) return
        const ct = response.headers()['content-type'] || ''
        if (response.request().resourceType() === 'document') {
          const buf = await response.body()
          htmlRaw = buf.length
          htmlGzip = gzipSync(buf).length
        }
        else if (response.request().resourceType() === 'script' || ct.includes('javascript')) {
          const buf = await response.body()
          jsAssets.push({ path: new URL(url).pathname, raw: buf.length, gzip: gzipSync(buf).length })
        }
      }
      catch {
        // response body unavailable for aborted/redirected request
      }
    })
    await page.goto(`${BASE_URL}${path}`, { waitUntil: 'networkidle' })
    await page.waitForTimeout(250)
    const inlineScriptBytes = await page.evaluate(() => {
      return [...document.querySelectorAll('script:not([type="application/ld+json"]):not([src])')]
        .map(s => s.textContent || '')
        .join('\n')
    })
    const inlineGzip = inlineScriptBytes.length ? gzipSync(Buffer.from(inlineScriptBytes)).length : 0
    const extGzip = jsAssets.reduce((sum, a) => sum + a.gzip, 0)
    const totalGzip = extGzip + inlineGzip
    const inlineStyleBytes = await page.evaluate(() => {
      const css = [...document.querySelectorAll('style')].map(s => s.textContent || '').join('\n')
      return css.length
    })
    results.push({
      path,
      files: jsAssets.length,
      extJsGzip: extGzip,
      inlineJsGzip: inlineGzip,
      totalJsGzip: totalGzip,
      htmlRaw,
      htmlGzip,
      inlineCssRaw: inlineStyleBytes,
      assets: jsAssets,
    })
    await context.close()
  }
  return results
}

function fmtKb(bytes) {
  return `${(bytes / 1024).toFixed(2)} KB`
}

rmSync(DB_DIR, { recursive: true, force: true })
mkdirSync(DB_DIR, { recursive: true })

const server = spawn('node', ['./dist/server/entry.mjs'], {
  env: {
    ...process.env,
    HOST: '127.0.0.1',
    PORT: String(PORT),
    DB_URL,
    SITE_URL: BASE_URL,
    MICH_SITE_LIVE: 'true',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
})

let browser
let failed = false

try {
  await waitForServer(`${BASE_URL}/`)
  browser = await chromium.launch({
    executablePath: existsSync(CHROME) ? CHROME : undefined,
  })

  console.log('\n=== Phase 1: With active Bandeau (default seed) — budget <= 30 KB gzip ===')
  const withBanner = await measureRoutes(browser, [...ALL_ROUTES, ...STATIC_ROUTES])
  for (const r of withBanner) {
    const ok = r.totalJsGzip <= MAX_PUBLIC_GZIP
    if (!ok) failed = true
    console.log(
      `${ok ? 'PASS' : 'FAIL'} ${r.path.padEnd(28)} total=${fmtKb(r.totalJsGzip).padStart(8)} (ext=${fmtKb(r.extJsGzip)}, inline=${fmtKb(r.inlineJsGzip)}, ${r.files} files) | html=${fmtKb(r.htmlGzip)} gz`,
    )
  }

  // Disable active modal messages to verify static routes without Bandeau <= 10 KB gzip
  const client = createClient({ url: DB_URL })
  await client.execute('UPDATE modal_messages SET enabled = 0')
  client.close()

  console.log('\n=== Phase 2: Static routes with NO active Bandeau — budget <= 10 KB gzip ===')
  const withoutBanner = await measureRoutes(browser, STATIC_ROUTES)
  for (const r of withoutBanner) {
    const ok = r.totalJsGzip <= MAX_STATIC_GZIP
    if (!ok) failed = true
    console.log(
      `${ok ? 'PASS' : 'FAIL'} ${r.path.padEnd(28)} total=${fmtKb(r.totalJsGzip).padStart(8)} (ext=${fmtKb(r.extJsGzip)}, inline=${fmtKb(r.inlineJsGzip)}, ${r.files} files) | html=${fmtKb(r.htmlGzip)} gz`,
    )
  }

  console.log('')
  if (failed) {
    console.error('JS budget check FAILED')
    process.exitCode = 1
  }
  else {
    console.log('All JS gzip budgets PASSED')
  }
}
finally {
  await browser?.close()
  server.kill('SIGTERM')
}
