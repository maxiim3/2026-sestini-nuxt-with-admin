import { expect, test } from '@playwright/test'

const FRENCH_ONLY = ['/pignan', '/vic-la-gardiole', '/villeneuve-les-maguelone', '/faq', '/savoir-faire', '/montpellier-et-alentours']
/** Copies traduites retirées : elles redirigent vers la page française */
const REMOVED = ['en', 'es', 'it'].flatMap(locale => FRENCH_ONLY.map(path => ({ path, url: `/${locale}${path}` })))

test.beforeEach(async ({ page }) => {
  // L'animation d'intro et la modale de bienvenue sont testées à part : on les considère déjà vues
  await page.addInitScript(() => {
    const getItem = Storage.prototype.getItem
    Storage.prototype.getItem = function (key: string) {
      if (key === 'mich:intro-rebrand:v2') return JSON.stringify({ views: 99 })
      return key.startsWith('mich:notice:') ? '1' : getItem.call(this, key)
    }
  })
})

test('accueil', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', e => errors.push(String(e)))
  await page.goto('/')
  await expect(page.locator('h1')).toHaveCount(1)
  await expect(page.locator('a[href^="tel:"]:visible').first()).toBeVisible()
  await expect(page.locator('#prod-newsletter-email')).toBeVisible()
  expect(errors).toEqual([])
})

test('modale de bienvenue', async ({ browser }, testInfo) => {
  const page = await browser.newPage({ baseURL: testInfo.project.use.baseURL })
  const errors: string[] = []
  page.on('pageerror', e => errors.push(String(e)))
  await page.addInitScript(() => {
    localStorage.setItem('mich:intro-rebrand:v2', JSON.stringify({ views: 99 }))
    // Une ancienne clé sestini:notice:* ne doit ni bloquer le nouveau bandeau ni provoquer d'erreur
    localStorage.setItem('sestini:notice:legacy', '1')
  })
  await page.goto('/', { waitUntil: 'networkidle' })
  const dialog = page.getByRole('dialog')
  const banner = page.getByRole('region', { name: 'Annonce en cours' })

  // Bandeau non intrusif par défaut (pas d'interstitiel bloquant au chargement)
  await expect(dialog).toHaveCount(0)
  await expect(banner).toBeVisible({ timeout: 15_000 })

  // Ouverture de la modale au clic + piège et restauration du focus
  const moreBtn = banner.getByRole('button', { name: 'En savoir plus' })
  await moreBtn.click()
  await expect(dialog).toBeVisible()
  await expect(page.getByRole('button', { name: 'Fermer le message' })).toBeFocused()

  // Vérifie le piège de focus (Shift+Tab boucle à l'intérieur de la modale)
  await page.keyboard.press('Shift+Tab')
  const focusInsideDialog = await page.evaluate(() => Boolean(document.activeElement?.closest('[role="dialog"]')))
  expect(focusInsideDialog).toBe(true)

  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(moreBtn).toBeFocused()

  // Fermeture persistante du bandeau
  await banner.getByRole('button', { name: 'Fermer le bandeau' }).click()
  await expect(banner).toHaveCount(0)
  const storedKeys = await page.evaluate(() => Object.keys(localStorage))
  expect(storedKeys.some(k => k.startsWith('mich:notice:'))).toBe(true)
  expect(errors).toEqual([])
  await page.reload()
  await page.waitForTimeout(800)
  await expect(banner).toHaveCount(0)
  await expect(dialog).toHaveCount(0)

  // Bouton discret de réouverture dans le pied de page + restauration du focus
  const reopen = page.getByRole('button', { name: 'Voir l\'annonce' })
  await reopen.scrollIntoViewIfNeeded()
  await reopen.click()
  await expect(dialog).toBeVisible()
  await page.getByRole('button', { name: 'Fermer le message' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(reopen).toBeFocused()
})

test('la carte : sections, filtres et allergènes', async ({ page }) => {
  await page.goto('/la-carte')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/la carte/i)
  const pizzas = page.locator('article[aria-labelledby^="pizza-"]')
  await expect(pizzas).toHaveCount(15)

  // Aucune pizza du moment active : ni section ni filtre
  await expect(page.getByRole('button', { name: 'Pizzas du Moment' })).toHaveCount(0)

  // Masquer les spéciales puis les réafficher
  const specialsToggle = page.getByRole('button', { name: 'Pizzas Spéciales' })
  await specialsToggle.click()
  expect(await pizzas.count()).toBeLessThan(15)
  await specialsToggle.click()
  await expect(pizzas).toHaveCount(15)

  // Les allergènes de la pâte sont rappelés une fois en tête de carte
  await expect(page.getByText(/contiennent du soja, du gluten et du lait/)).toBeVisible()

  // Passage à l'onglet boissons puis retour aux pizzas
  await page.getByRole('button', { name: 'boissons' }).click()
  await expect(pizzas).toHaveCount(0)
  await page.getByRole('button', { name: 'pizzas' }).click()
  await expect(pizzas).toHaveCount(15)
})

test('versions traduites', async ({ page }) => {
  await page.goto('/en/menu')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/menu/i)
  await expect(page.locator('html')).toHaveAttribute('lang', /en/)
  await page.goto('/it/dove-siamo')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/dove siamo/i)
  await expect(page.locator('#horaires-semaine')).toHaveText('Orari della settimana')

  // Mots du planning, calculés dans la langue de la page
  for (const [path, day, from] of [['/en', 'Wednesday', 'From 18:00'], ['/es', 'miércoles', 'Desde las 18:00'], ['/it', 'mercoledì', 'Dalle 18:00']] as const) {
    await page.goto(path)
    await expect(page.locator('#ce-soir ul a[href="/pignan"]').first()).toContainText(day)
    await expect(page.locator('#ce-soir ul a[href="/pignan"]').first()).toContainText(from)
    await expect(page.locator('main')).not.toContainText(/Commander|Où nous trouver|Dès 18h|Fermé/)
  }
})

test('page introuvable : traduite, avec des liens utiles', async ({ page }) => {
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

test('nous trouver : planning et jamais d’heure de fermeture', async ({ page }) => {
  await page.goto('/nous-trouver', { waitUntil: 'networkidle' })
  const rows = page.locator('ol > li')
  const first = await rows.count()
  expect(first).toBeGreaterThan(0)
  const more = page.getByRole('button', { name: 'Voir les deux semaines suivantes' })
  await more.scrollIntoViewIfNeeded()
  await more.click()
  await expect.poll(() => rows.count()).toBeGreaterThan(first)
  await expect(page.locator('body')).not.toContainText(/jusqu/i)
})

test('pages locales, redirections 301 et SEO', async ({ page, request }) => {
  const siteLive = process.env.MICH_SITE_LIVE === 'true'

  const pignanRes = await page.goto('/pignan')
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/Pignan/)
  const cityJsonLd = await page.locator('script[type="application/ld+json"]').allTextContents()
  expect(cityJsonLd.join('')).toContain('"FAQPage"')

  const robotsRes = await request.get('/robots.txt')
  expect(robotsRes.ok()).toBe(true)
  const robotsText = await robotsRes.text()

  const sitemapRes = await request.get('/sitemap.xml')
  const llmsRes = await request.get('/llms.txt')
  expect(llmsRes.ok()).toBe(true)
  const llmsText = await llmsRes.text()
  for (const [locale, words] of [['en', 'Wood-fired pizza truck'], ['es', 'Camión de pizzas'], ['it', 'Furgone delle pizze']] as const) {
    const res = await request.get(`/${locale}/llms.txt`)
    expect(res.headers()['content-type'], locale).toContain('text/plain')
    expect(await res.text(), locale).toContain(siteLive ? words : 'temporairement désactivée')
  }
  expect((await request.get('/de/llms.txt')).status()).toBe(404)

  if (siteLive) {
    expect(pignanRes?.headers()['x-robots-tag'] ?? '').not.toContain('noindex')
    expect(robotsText).toContain('Allow: /')
    expect(robotsText).not.toMatch(/^Disallow:\s*\/\s*$/m)
    expect(sitemapRes.ok()).toBe(true)
    const pathsOf = (xml: string) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => new URL(match[1]!).pathname)
    const sitemaps = pathsOf(await sitemapRes.text())
    expect(sitemaps).toContain('/__sitemap__/fr-FR.xml')
    const paths: string[] = []
    for (const sitemap of sitemaps) {
      const res = await request.get(sitemap)
      expect(res.ok(), sitemap).toBe(true)
      paths.push(...pathsOf(await res.text()))
    }
    expect(paths).toEqual(expect.arrayContaining(['/pignan', '/faq', '/en/menu', '/es/carta', '/it/dove-siamo']))
    expect(paths.filter(path => REMOVED.some(({ url }) => url === path))).toEqual([])
    expect(llmsText).not.toContain('temporairement désactivée')
  }
  else {
    expect(pignanRes?.headers()['x-robots-tag']).toContain('noindex')
    expect(robotsText).toMatch(/^Disallow:\s*\/\s*$/m)
    expect(sitemapRes.status()).toBe(404)
    expect(llmsRes.headers()['x-robots-tag']).toContain('noindex')
    expect(llmsText).toContain('temporairement désactivée')
  }

  const homeRedirect = await request.get('/home', { maxRedirects: 0 })
  expect(homeRedirect.status()).toBe(301)
  const accueilRedirect = await request.get('/accueil', { maxRedirects: 0 })
  expect(accueilRedirect.status()).toBe(301)

  await page.goto('/la-carte')
  const cardJsonLd = await page.locator('script[type="application/ld+json"]').allTextContents()
  expect(cardJsonLd.join('')).toContain('"Menu"')
  const manifest = await (await request.get('/manifest.webmanifest')).json()
  expect(manifest.shortcuts).toHaveLength(3)
})

test('pages en français seulement : redirections, hreflang et liens', async ({ page, request }) => {
  for (const { path, url } of REMOVED) {
    const res = await request.get(`${url}?utm_source=x&a=1`, { maxRedirects: 0 })
    expect(res.status(), url).toBe(301)
    expect(res.headers().location, url).toBe(`${path}?utm_source=x&a=1`)
  }

  const links = () => page.locator('a[href], link[href]').evaluateAll(els => els.map(el => new URL(el.getAttribute('href')!, location.href).pathname))
  const removedUrls = REMOVED.map(({ url }) => url)
  for (const path of [...FRENCH_ONLY, '/', '/en', '/es/carta', '/it/dove-siamo']) {
    await page.goto(path)
    expect((await links()).filter(href => removedUrls.includes(href)), path).toEqual([])
  }

  await page.goto('/faq', { waitUntil: 'networkidle' })
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/faq$/)
  expect(await page.locator('link[hreflang]').evaluateAll(els => els.map(el => el.getAttribute('hreflang')).sort())).toEqual(['fr', 'fr-FR', 'x-default'])
  await page.locator('footer select').selectOption('en')
  await expect(page).toHaveURL(/\/en$/)
})

test('impression : la carte A4 est prête à imprimer', async ({ page }) => {
  await page.goto('/print/carte?format=A4')
  await expect(page.locator('[data-print-ready="1"]')).toHaveCount(1, { timeout: 15_000 })
  await expect(page.getByText('07 88 52 91 78').first()).toBeVisible()
})
