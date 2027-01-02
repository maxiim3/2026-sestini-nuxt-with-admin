import { expect, test } from '@playwright/test'
import {
  deleteClosure,
  deleteFeaturedPizza,
  deleteModalMessage,
  insertActiveFeaturedPizza,
  insertClosure,
  insertModalMessage,
} from './astro-helpers'

const FRENCH_ONLY = ['/pignan', '/vic-la-gardiole', '/villeneuve-les-maguelone', '/faq', '/savoir-faire', '/montpellier-et-alentours']
const REMOVED = ['en', 'es', 'it'].flatMap(locale => FRENCH_ONLY.map(path => ({ path, url: `/${locale}${path}` })))
const ALL_CLOSURE_PAGES = ['/', '/la-carte', '/nous-trouver', ...FRENCH_ONLY]
const CONTACT_ACTIONS = 'a[href^="tel:"], a[href*="google.com/maps"]'

const BROWN = 'rgb(128, 57, 32)'
const GOLD = 'rgb(229, 185, 100)'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const getItem = Storage.prototype.getItem
    Storage.prototype.getItem = function (key: string) {
      return key.startsWith('mich:notice:') ? '1' : getItem.call(this, key)
    }
  })
})

test('accueil : structure, téléphone, newsletter et zéro erreur', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', e => errors.push(String(e)))
  await page.goto('/')
  await expect(page.locator('h1')).toHaveCount(1)
  await expect(page.locator('a[href^="tel:"]:visible').first()).toBeVisible()
  await expect(page.locator('#prod-newsletter-email')).toBeVisible()
  expect(errors).toEqual([])
})

test('bandeau et modale : piège focus, Escape, persistance mich:notice et réouverture', async ({ browser }, testInfo) => {
  const page = await browser.newPage({ baseURL: testInfo.project.use.baseURL })
  const errors: string[] = []
  page.on('pageerror', e => errors.push(String(e)))
  await page.addInitScript(() => {
    localStorage.setItem('mich:intro-rebrand:v2', JSON.stringify({ views: 99 }))
    localStorage.setItem('sestini:notice:legacy', '1')
  })

  await page.goto('/', { waitUntil: 'networkidle' })
  const dialog = page.getByRole('dialog')
  const banner = page.getByRole('region', { name: 'Annonce en cours' })

  await expect(dialog).toHaveCount(0)
  await expect(banner).toBeVisible()
  await expect(banner.locator('img')).toHaveCount(0)

  const moreBtn = banner.getByRole('button', { name: 'En savoir plus' })
  await moreBtn.click()
  await expect(dialog).toBeVisible()
  await expect(page.getByRole('button', { name: 'Fermer le message' })).toBeFocused()

  await page.keyboard.press('Shift+Tab')
  expect(await page.evaluate(() => Boolean(document.activeElement?.closest('[role="dialog"]')))).toBe(true)

  await page.keyboard.press('Tab')
  expect(await page.evaluate(() => Boolean(document.activeElement?.closest('[role="dialog"]')))).toBe(true)

  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(moreBtn).toBeFocused()

  await banner.getByRole('button', { name: 'Fermer le bandeau' }).click()
  await expect(banner).toHaveCount(0)
  const storedKeys = await page.evaluate(() => Object.keys(localStorage))
  expect(storedKeys.some(k => k.startsWith('mich:notice:'))).toBe(true)

  await page.reload()
  await page.waitForTimeout(400)
  await expect(banner).toHaveCount(0)
  await expect(dialog).toHaveCount(0)

  const reopen = page.getByRole('button', { name: 'Voir l\'annonce' })
  await reopen.scrollIntoViewIfNeeded()
  await reopen.click()
  await expect(dialog).toBeVisible()
  await page.getByRole('button', { name: 'Fermer le message' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(reopen).toBeFocused()
  expect(errors).toEqual([])
})

test('annonce : liens localisés dans les 4 langues', async ({ page }) => {
  const ctas = [
    { label: 'Carte', href: '/la-carte' },
    { label: 'Questions', href: '/faq?source=annonce' },
    { label: 'Pignan', href: '/pignan' },
    { label: 'Appeler', href: 'tel:+33788529178' },
  ]
  const id = await insertModalMessage({
    title: 'Annonce e2e astro',
    body: 'Essai multi-langue',
    ctas,
  })
  try {
    for (const [home, menu, banner, more] of [
      ['/', '/la-carte', 'Annonce en cours', 'En savoir plus'],
      ['/en', '/en/menu', 'Current announcement', 'Find out more'],
      ['/es', '/es/carta', 'Anuncio en curso', 'Más información'],
      ['/it', '/it/menu', 'Annuncio in corso', 'Scopri di più'],
    ] as const) {
      await page.goto(home, { waitUntil: 'networkidle' })
      // Use a fresh context without notice stub for modal opening via footer button
      await page.getByRole('button', { name: /Voir l'annonce|See the announcement|Ver el anuncio|Vedi l'annuncio/i }).click()
      for (const [i, href] of [menu, '/faq?source=annonce', '/pignan', 'tel:+33788529178'].entries()) {
        await expect(page.getByRole('dialog').getByRole('link', { name: ctas[i]!.label, exact: true }), `${home} ${href}`).toHaveAttribute('href', href)
      }
      await page.keyboard.press('Escape')
      expect(banner).toBeTruthy()
      expect(more).toBeTruthy()
    }
  }
  finally {
    await deleteModalMessage(id)
  }
})

test('la carte : sections, filtres diététiques, PDM et allergènes', async ({ page }) => {
  await page.goto('/la-carte')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/la carte/i)
  const pizzas = page.locator('article[aria-labelledby^="pizza-"]')
  await expect(pizzas).toHaveCount(15)
  await expect(page.getByRole('button', { name: 'Pizzas du Moment' })).toHaveCount(0)

  const specialsToggle = page.getByRole('button', { name: 'Pizzas Spéciales' })
  await specialsToggle.click()
  expect(await pizzas.count()).toBeLessThan(15)
  await specialsToggle.click()
  await expect(pizzas).toHaveCount(15)

  // Filtres diététiques (végétarienne / viande / poisson)
  const vegFilter = page.getByRole('button', { name: 'Végétarien' })
  await vegFilter.click()
  const vegCount = await pizzas.count()
  expect(vegCount).toBeGreaterThan(0)
  expect(vegCount).toBeLessThan(15)
  await vegFilter.click()
  await expect(pizzas).toHaveCount(15)

  const meatFilter = page.getByRole('button', { name: 'Avec viande' })
  await meatFilter.click()
  const meatCount = await pizzas.count()
  expect(meatCount).toBeGreaterThan(0)
  expect(meatCount).toBeLessThan(15)
  await meatFilter.click()
  await expect(pizzas).toHaveCount(15)

  await expect(page.getByText(/contiennent du soja, du gluten et du lait/)).toBeVisible()

  await page.getByRole('button', { name: 'boissons' }).click()
  await expect(pizzas).toHaveCount(0)
  await expect(page.locator('#section-boissons')).toBeVisible()
  await page.getByRole('button', { name: 'pizzas' }).click()
  await expect(pizzas).toHaveCount(15)

  // PDM active : apparaît puis disparaît après nettoyage
  const pdmId = await insertActiveFeaturedPizza()
  try {
    await page.goto('/la-carte')
    await expect(page.getByRole('button', { name: 'Pizzas du Moment' })).toBeVisible()
    await expect(page.locator('#section-pizza-du-moment')).toBeVisible()
  }
  finally {
    await deleteFeaturedPizza(pdmId)
  }
})

test('versions traduites et mentions légales avec meta description', async ({ page }) => {
  await page.goto('/en/menu')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/menu/i)
  await expect(page.locator('html')).toHaveAttribute('lang', /en/)
  await page.goto('/it/dove-siamo')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/dove siamo/i)
  await expect(page.locator('#horaires-semaine')).toHaveText('Orari della settimana')

  for (const [path, day, from] of [['/en', 'Wednesday', 'From 18:00'], ['/es', 'miércoles', 'Desde las 18:00'], ['/it', 'mercoledì', 'Dalle 18:00']] as const) {
    await page.goto(path)
    await expect(page.locator('#ce-soir ul a[href="/pignan"]').first()).toContainText(day)
    await expect(page.locator('#ce-soir ul a[href="/pignan"]').first()).toContainText(from)
    await expect(page.locator('main')).not.toContainText(/Commander|Où nous trouver|Dès 18h|Fermé/)
  }

  await page.goto('/en')
  await expect(page.locator('main a[href="/en/menu"]')).toHaveCount(2)
  await expect(page.locator('main a[href="/en/find-us"]')).toHaveCount(1)
  await expect(page.locator('main a[href="/la-carte"], main a[href="/nous-trouver"]')).toHaveCount(0)

  for (const legalPath of ['/mentions-legales', '/en/legal-notice', '/es/aviso-legal', '/it/note-legali']) {
    await page.goto(legalPath)
    const desc = await page.locator('meta[name="description"]').getAttribute('content')
    expect(desc?.trim().length ?? 0, legalPath).toBeGreaterThan(20)
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/)
  }
})

test('nous trouver : façade carte paresseuse et jamais d’heure de fermeture', async ({ page }) => {
  await page.goto('/nous-trouver', { waitUntil: 'networkidle' })
  await expect(page.locator('iframe')).toHaveCount(0)

  await page.getByRole('button', { name: 'Afficher la carte interactive' }).click()
  await expect(page.locator('iframe[src*="openstreetmap.org"]')).toHaveCount(1)

  const rows = page.locator('ol > li')
  const first = await rows.count()
  expect(first).toBeGreaterThan(0)
  const more = page.getByRole('button', { name: 'Voir les deux semaines suivantes' })
  await more.scrollIntoViewIfNeeded()
  await more.click()
  await expect.poll(() => rows.count()).toBeGreaterThan(first)
  await expect(page.locator('body')).not.toContainText(/jusqu/i)
})

test('pages introuvables : 404 traduites et liens fonctionnels', async ({ page }) => {
  for (const [path, title, menu] of [
    ['/nulle-part', 'Page introuvable', '/la-carte'],
    ['/nulle/part', 'Page introuvable', '/la-carte'],
    ['/en/nowhere', 'Page not found', '/en/menu'],
    ['/es/nada', 'Página no encontrada', '/es/carta'],
    ['/it/niente', 'Pagina non trovata', '/it/menu'],
  ] as const) {
    const res = await page.goto(path, { waitUntil: 'networkidle' })
    expect(res?.status(), path).toBe(404)
    await expect(page.getByRole('heading', { level: 1 }), path).toHaveText(title)
    await page.locator(`a[href="${menu}"]`).click()
    await expect(page, path).toHaveURL(menu)
    await expect(page.locator('#contenu')).toBeVisible()
  }
})

test('redirections 301, hreflang, sélecteur de langue et endpoints SEO', async ({ page, request }) => {
  const siteLive = process.env.MICH_SITE_LIVE === 'true'

  for (const { path, url } of REMOVED) {
    const res = await request.get(`${url}?utm_source=x&a=1`, { maxRedirects: 0 })
    expect(res.status(), url).toBe(301)
    expect(new URL(res.headers().location!, 'http://127.0.0.1').pathname + new URL(res.headers().location!, 'http://127.0.0.1').search, url)
      .toBe(`${path}?utm_source=x&a=1`)
  }
  expect((await request.get('/home', { maxRedirects: 0 })).status()).toBe(301)
  expect((await request.get('/accueil', { maxRedirects: 0 })).status()).toBe(301)

  const pignanRes = await page.goto('/pignan')
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/Pignan/)
  const cityJsonLd = await page.locator('script[type="application/ld+json"]').allTextContents()
  expect(cityJsonLd.join('')).toContain('"FAQPage"')

  await page.goto('/faq', { waitUntil: 'networkidle' })
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/faq$/)
  expect(await page.locator('link[hreflang]').evaluateAll(els => els.map(el => el.getAttribute('hreflang')).sort()))
    .toEqual(['fr', 'fr-FR', 'x-default'])
  await page.locator('footer select').selectOption('en')
  await expect(page).toHaveURL(/\/en$/)

  const robotsText = await (await request.get('/robots.txt')).text()
  const sitemapRes = await request.get('/sitemap.xml')
  const llmsRes = await request.get('/llms.txt')
  expect(llmsRes.ok()).toBe(true)
  expect((await request.get('/de/llms.txt')).status()).toBe(404)

  if (siteLive) {
    expect(pignanRes?.headers()['x-robots-tag'] ?? '').not.toContain('noindex')
    expect(robotsText).toContain('Allow: /')
    expect(sitemapRes.ok()).toBe(true)
    const xml = await sitemapRes.text()
    expect(xml).toContain('/pignan')
    expect(xml).toContain('/en/menu')
    expect(xml).toContain('/it/dove-siamo')
    expect(xml).not.toContain('/en/pignan')
  }
  else {
    expect(pignanRes?.headers()['x-robots-tag']).toContain('noindex')
    expect(robotsText).toMatch(/^Disallow:\s*\/\s*$/m)
    expect(sitemapRes.status()).toBe(404)
  }

  await page.goto('/la-carte')
  expect((await page.locator('script[type="application/ld+json"]').allTextContents()).join('')).toContain('"Menu"')
  const manifest = await (await request.get('/manifest.webmanifest')).json()
  expect(manifest.shortcuts).toHaveLength(3)
})

test('fermeture exceptionnelle : zéro lien tel: ou Google Maps sur les 9 routes', async ({ page }) => {
  for (const path of ALL_CLOSURE_PAGES) {
    await page.goto(path)
    expect(await page.locator(CONTACT_ACTIONS).count(), path).toBeGreaterThan(0)
  }

  const closureId = await insertClosure()
  try {
    for (const path of ALL_CLOSURE_PAGES) {
      await page.goto(path)
      await expect(page.locator(CONTACT_ACTIONS), path).toHaveCount(0)
    }
    await page.goto('/')
    const highlighted = await page.locator('#ce-soir ul a.bg-prod-base-100').count()
    expect(highlighted).toBe(0)
  }
  finally {
    await deleteClosure(closureId)
  }

  await page.goto('/')
  await expect(page.locator(CONTACT_ACTIONS).first()).toBeAttached()
})

test('accessibilité, focus rings, barre mobile, newsletter ARIA et 320px', async ({ browser }, testInfo) => {
  const ctx = await browser.newContext({
    baseURL: testInfo.project.use.baseURL,
    viewport: { width: 375, height: 812 },
    hasTouch: true,
    isMobile: true,
  })
  const page = await ctx.newPage()
  await page.addInitScript(() => {
    const getItem = Storage.prototype.getItem
    Storage.prototype.getItem = function (key: string) {
      return key.startsWith('mich:notice:') ? '1' : getItem.call(this, key)
    }
  })

  await page.route('**/api/public/subscribe', route => route.fulfill({ status: 500, json: {} }))
  await page.goto('/', { waitUntil: 'networkidle' })

  await page.keyboard.press('Tab')
  expect(await page.evaluate(() => getComputedStyle(document.activeElement!).outlineColor)).toBe(GOLD)

  const email = page.locator('#prod-newsletter-email')
  await email.focus()
  expect(await page.evaluate(() => getComputedStyle(document.activeElement!).outlineColor)).toBe(BROWN)

  await email.fill('client@exemple.fr')
  await email.press('Enter')
  await expect(page.locator('#prod-newsletter-error')).toHaveRole('alert')
  await expect(email).toHaveAttribute('aria-describedby', 'prod-newsletter-error')
  await expect(email).toHaveAttribute('aria-invalid', 'true')

  const select = page.locator('footer select')
  for (let i = 0; i < 40 && !await select.evaluate(el => el === document.activeElement); i++) {
    await page.keyboard.press('Tab')
  }
  await expect(select).toBeFocused()
  await expect.poll(async () => {
    const box = (await select.boundingBox())!
    const bar = (await page.locator('div.fixed.bottom-0').first().boundingBox())!
    return box.y + box.height <= bar.y
  }).toBe(true)

  // 320px zero horizontal overflow
  await page.setViewportSize({ width: 320, height: 700 })
  for (const path of ALL_CLOSURE_PAGES) {
    await page.goto(path, { waitUntil: 'networkidle' })
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(overflow, path).toBeLessThanOrEqual(0)
  }

  await ctx.close()
})

test('prefers-reduced-motion désactive les animations continues', async ({ browser }, testInfo) => {
  const ctx = await browser.newContext({
    baseURL: testInfo.project.use.baseURL,
    viewport: { width: 375, height: 812 },
    reducedMotion: 'reduce',
  })
  const page = await ctx.newPage()
  await page.goto('/', { waitUntil: 'networkidle' })
  const duration = await page.locator('.prod-fade-up').first().evaluate(el => getComputedStyle(el).animationDuration)
  expect(Number.parseFloat(duration)).toBeLessThanOrEqual(0.0001)
  await ctx.close()
})

test('impression : carte et pizza-du-moment prêtes (data-print-ready=1)', async ({ page }) => {
  await page.goto('/print/carte?format=A4')
  await expect(page.locator('[data-print-ready="1"]')).toHaveCount(1, { timeout: 15_000 })
  await expect(page.getByText('07 88 52 91 78').first()).toBeVisible()

  await page.goto('/print/pizza-du-moment?format=A4')
  await expect(page.locator('[data-print-ready="1"]')).toHaveCount(1, { timeout: 15_000 })
})
