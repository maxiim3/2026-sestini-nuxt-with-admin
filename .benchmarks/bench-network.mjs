import { spawn } from 'node:child_process'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { gzipSync } from 'node:zlib'
import { chromium } from '@playwright/test'

const PORT = Number(process.env.BENCH_PORT || 3499)
const BASE = process.env.BENCH_BASE_URL || `http://localhost:${PORT}`
const ROUTES = ['/', '/la-carte', '/nous-trouver', '/pignan', '/mentions-legales']
const OUT_FILE = resolve(process.env.BENCH_OUT || '.benchmarks/after-network.json')
const SERVER_ENTRY = process.env.BENCH_ENTRY || '.output/server/index.mjs'
const CHROME_PATH = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

const median = (arr) => {
  const s = [...arr].sort((a, b) => a - b)
  const mid = Math.floor(s.length / 2)
  return s.length % 2 ? s[mid] : Math.round(((s[mid - 1] + s[mid]) / 2) * 100) / 100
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

async function run() {
  const dbDir = resolve('.data/bench')
  const externalServer = Boolean(process.env.BENCH_BASE_URL)
  let server
  let serverErr = ''

  if (!externalServer) {
    await rm(dbDir, { recursive: true, force: true })
    await mkdir(dbDir, { recursive: true })
    server = spawn(process.execPath, [SERVER_ENTRY], {
      env: {
        ...process.env,
        PORT: String(PORT),
        NUXT_DB_URL: process.env.NUXT_DB_URL || 'file:.data/bench/mich.db',
        DB_URL: process.env.DB_URL || 'file:.data/bench/mich.db',
        NUXT_SESSION_PASSWORD: 'bench-session-password-at-least-32-chars',
        MICH_SITE_LIVE: process.env.MICH_SITE_LIVE || 'false',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    server.stderr.on('data', (d) => {
      serverErr += d.toString()
    })
  }

  const results = {
    meta: {
      capturedAt: new Date().toISOString(),
      nodeVersion: process.version,
      baseUrl: BASE,
      michSiteLive: process.env.MICH_SITE_LIVE || 'false',
      routes: ROUTES,
    },
    endpoints: {},
    pages: {},
    overflow320: {},
  }

  let browser
  try {
    const bootStart = Date.now()
    await waitForServer(`${BASE}/api/public/site`)
    results.meta.bootMs = externalServer ? null : Date.now() - bootStart

    const checkEndpoints = ['/robots.txt', '/sitemap.xml', '/llms.txt', '/appeler', '/api/public/widget', '/api/public/site', '/home', '/accueil', '/en/pignan']
    for (const ep of checkEndpoints) {
      const res = await fetch(`${BASE}${ep}`, { redirect: 'manual' })
      const body = await res.text()
      results.endpoints[ep] = {
        status: res.status,
        location: res.headers.get('location'),
        cacheControl: res.headers.get('cache-control'),
        xRobotsTag: res.headers.get('x-robots-tag'),
        bytes: Buffer.byteLength(body),
      }
    }

    for (const route of ROUTES) {
      const coldStart = performance.now()
      const coldRes = await fetch(`${BASE}${route}`)
      const coldHtml = await coldRes.text()
      const coldMs = Math.round((performance.now() - coldStart) * 10) / 10

      const warmTimes = []
      for (let i = 0; i < 5; i++) {
        const t0 = performance.now()
        const r = await fetch(`${BASE}${route}`)
        await r.text()
        warmTimes.push(Math.round((performance.now() - t0) * 10) / 10)
      }

      results.pages[route] = {
        status: coldRes.status,
        headers: {
          contentType: coldRes.headers.get('content-type'),
          xRobotsTag: coldRes.headers.get('x-robots-tag'),
          xContentTypeOptions: coldRes.headers.get('x-content-type-options'),
          referrerPolicy: coldRes.headers.get('referrer-policy'),
          xFrameOptions: coldRes.headers.get('x-frame-options'),
          permissionsPolicy: coldRes.headers.get('permissions-policy'),
          cacheControl: coldRes.headers.get('cache-control'),
        },
        htmlRawBytes: Buffer.byteLength(coldHtml),
        htmlGzipBytes: gzipSync(Buffer.from(coldHtml)).length,
        coldTtfbMs: coldMs,
        warmTtfbMedianMs: median(warmTimes),
        jsonLdCount: (coldHtml.match(/type="application\/ld\+json"/g) || []).length,
      }
    }

    browser = await chromium.launch({
      headless: true,
      ...(CHROME_PATH ? { executablePath: CHROME_PATH } : {}),
    })

    for (const route of ROUTES) {
      const context = await browser.newContext({
        viewport: { width: 412, height: 915 },
        deviceScaleFactor: 2.625,
        isMobile: true,
        hasTouch: true,
      })
      const page = await context.newPage()
      const resources = []
      const errors = []

      page.on('pageerror', e => errors.push(String(e)))
      page.on('response', async (res) => {
        try {
          const url = res.url()
          const req = res.request()
          const type = req.resourceType()
          const status = res.status()
          if (status >= 300 && status < 400) return
          const buf = await res.body().catch(() => Buffer.alloc(0))
          const isText = ['script', 'stylesheet', 'document', 'xhr', 'fetch', 'other'].includes(type)
          resources.push({
            url,
            sameOrigin: url.startsWith(BASE),
            type,
            status,
            rawBytes: buf.length,
            gzipBytes: isText ? gzipSync(buf).length : buf.length,
          })
        }
        catch {
          // Ignore unreadable response bodies (e.g. aborted or opaque requests)
        }
      })

      await page.goto(`${BASE}${route}`, { waitUntil: 'networkidle' })
      await page.waitForTimeout(500)

      const domAudit = await page.evaluate(() => {
        const imgs = [...document.querySelectorAll('img')]
        const missingAlt = imgs.filter(img => img.getAttribute('alt') === null).length
        const brokenImgs = imgs.filter(img => img.complete && img.naturalWidth === 0).map(i => i.src)
        const emptyButtons = [...document.querySelectorAll('button')].filter((b) => {
          const label = (b.getAttribute('aria-label') || b.getAttribute('title') || b.textContent || '').trim()
          return !label
        }).length
        const emptyLinks = [...document.querySelectorAll('a')].filter((a) => {
          const label = (a.getAttribute('aria-label') || a.getAttribute('title') || a.textContent || '').trim()
          const hasImgAlt = [...a.querySelectorAll('img')].some(i => (i.getAttribute('alt') || '').trim())
          return !label && !hasImgAlt
        }).length
        const h1Count = document.querySelectorAll('h1').length
        const navTiming = performance.getEntriesByType('navigation')[0]
        const paints = performance.getEntriesByType('paint')
        const fcp = paints.find(p => p.name === 'first-contentful-paint')?.startTime ?? null
        return {
          h1Count,
          imgCount: imgs.length,
          missingAlt,
          brokenImgs,
          emptyButtons,
          emptyLinks,
          fcpMsLocal: fcp ? Math.round(fcp) : null,
          domContentLoadedMs: navTiming ? Math.round(navTiming.domContentLoadedEventEnd) : null,
          loadEventMs: navTiming ? Math.round(navTiming.loadEventEnd) : null,
          hasIntroDialog: Boolean(document.querySelector('[role="dialog"]')),
        }
      })

      const sumBy = (types) => {
        const items = resources.filter(r => types.includes(r.type))
        return {
          count: items.length,
          rawBytes: items.reduce((a, b) => a + b.rawBytes, 0),
          gzipBytes: items.reduce((a, b) => a + b.gzipBytes, 0),
        }
      }

      const jsItems = resources.filter(r => r.type === 'script').sort((a, b) => b.gzipBytes - a.gzipBytes)
      const externalOrigins = [...new Set(resources.filter(r => !r.sameOrigin).map(r => new URL(r.url).origin))]

      results.pages[route].resources = {
        totalCount: resources.length,
        totalRawBytes: resources.reduce((a, b) => a + b.rawBytes, 0),
        totalGzipBytes: resources.reduce((a, b) => a + b.gzipBytes, 0),
        js: sumBy(['script']),
        topJs: jsItems.slice(0, 6).map(x => ({
          name: x.url.replace(BASE, ''),
          rawBytes: x.rawBytes,
          gzipBytes: x.gzipBytes,
        })),
        css: sumBy(['stylesheet']),
        fonts: sumBy(['font']),
        images: sumBy(['image']),
        externalOrigins,
        pageErrors: errors,
      }
      results.pages[route].dom = domAudit
      await context.close()
    }

    const ctx320 = await browser.newContext({ viewport: { width: 320, height: 700 }, isMobile: true, hasTouch: true })
    const p320 = await ctx320.newPage()
    await p320.addInitScript(() => {
      localStorage.setItem('mich:intro-rebrand:v2', JSON.stringify({ views: 99 }))
      localStorage.setItem('mich:notice:all', '1')
      localStorage.setItem('sestini:notice:all', '1')
    })
    for (const route of ROUTES) {
      await p320.goto(`${BASE}${route}`, { waitUntil: 'networkidle' })
      const scrollWidth = await p320.evaluate(() => document.documentElement.scrollWidth)
      results.overflow320[route] = { scrollWidth, overflows: scrollWidth > 320 }
    }
    await ctx320.close()

    await mkdir(resolve('.benchmarks'), { recursive: true })
    await writeFile(OUT_FILE, JSON.stringify(results, null, 2))
    console.log(`Saved network/DOM audit to ${OUT_FILE}`)
  }
  finally {
    if (browser) await browser.close()
    if (server) {
      server.kill('SIGTERM')
      await new Promise(r => setTimeout(r, 300))
      await rm(dbDir, { recursive: true, force: true })
    }
    if (serverErr.trim()) console.error('Server stderr (last 500 chars):', serverErr.slice(-500))
  }
}

run().catch((e) => {
  console.error(e)
  process.exit(1)
})
