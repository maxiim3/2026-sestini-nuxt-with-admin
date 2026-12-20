// Captures d'écran du manifeste PWA. Nécessite le site lancé (BASE_URL, défaut http://localhost:3000).
import { chromium } from '@playwright/test'

const base = process.env.BASE_URL ?? 'http://localhost:3000'
const out = new URL('../public/screenshots/', import.meta.url).pathname
// --disable-site-isolation-trials évite le bug Chromium OOPIF qui divise la largeur des iframes
// cross-origin (carte OpenStreetMap) par deviceScaleFactor en mode headless.
const browser = await chromium.launch({
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
  args: ['--disable-site-isolation-trials'],
})

function trackMapTiles(page) {
  let pending = 0
  let loaded = 0
  const isTile = url => url.includes('tile.openstreetmap.org')

  page.on('request', (req) => {
    if (isTile(req.url())) pending++
  })
  const done = (req) => {
    if (!isTile(req.url())) return
    pending = Math.max(0, pending - 1)
    loaded++
  }
  page.on('requestfinished', done)
  page.on('requestfailed', done)

  return async () => {
    const iframe = page.locator('iframe[src*="openstreetmap.org"]')
    if (await iframe.count() === 0) return

    const mapFrame = page.frameLocator('iframe[src*="openstreetmap.org"]')
    await mapFrame.locator('.maplibregl-canvas, img.leaflet-tile').first().waitFor({ state: 'visible', timeout: 15000 })

    // Attend la fin de tous les téléchargements de tuiles OSM
    const deadline = Date.now() + 15000
    while (Date.now() < deadline && (loaded === 0 || pending > 0)) {
      await page.waitForTimeout(150)
    }

    const frame = page.frames().find(f => f.url().includes('openstreetmap.org'))
    if (!frame) return

    // Si l'embed utilise Leaflet (tuiles <img>), vérifie leur décodage complet ;
    // sinon (MapLibre GL <canvas>), laisse le rendu WebGL peindre deux frames.
    await frame.waitForFunction(() => {
      const tiles = Array.from(document.querySelectorAll('img.leaflet-tile'))
      if (tiles.length > 0) {
        return tiles.every(img => img.complete && img.naturalWidth > 0 && img.classList.contains('leaflet-tile-loaded'))
      }
      const canvas = document.querySelector('canvas.maplibregl-canvas')
      return Boolean(canvas && canvas.width > 0 && canvas.height > 0)
    }, undefined, { timeout: 15000 })

    await frame.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  }
}

async function shot(path, file, viewport, scale, { waitForMap = false } = {}) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: scale, reducedMotion: 'reduce' })
  try {
    const page = await context.newPage()
    const waitForTiles = waitForMap ? trackMapTiles(page) : null
    // Bandeau / modale d'accueil déjà vus (clé conforme à WelcomeModal.vue)
    await page.addInitScript(() => {
      const original = Storage.prototype.getItem
      Storage.prototype.getItem = function (key) {
        return key.startsWith('sestini:notice:') ? '1' : original.call(this, key)
      }
    })
    await page.goto(base + path, { waitUntil: 'networkidle' })
    await page.evaluate(() => document.fonts.ready)
    if (waitForTiles) {
      await waitForTiles()
    }
    await page.waitForTimeout(500)
    await page.screenshot({ path: out + file, type: 'jpeg', quality: 82 })
    console.log('✓', file)
  }
  finally {
    await context.close()
  }
}

try {
  await shot('/la-carte', 'mobile-carte.jpg', { width: 390, height: 844 }, 2)
  await shot('/nous-trouver', 'mobile-nous-trouver.jpg', { width: 390, height: 844 }, 2, { waitForMap: true })
  await shot('/la-carte', 'desktop-carte.jpg', { width: 1440, height: 900 }, 1)
}
finally {
  await browser.close()
}
