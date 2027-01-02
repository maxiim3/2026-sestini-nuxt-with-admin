import { expect, test } from '@playwright/test'

const INTRO_STORAGE_KEY = 'mich:intro-rebrand:v2'
const INTRO_SESSION_KEY = 'mich:intro:session'

test('1re visite, Passer l\'animation, CTA et absence bandeau WelcomeModal y compris après navigation SPA', async ({ browser }, testInfo) => {
  const context = await browser.newContext({ baseURL: testInfo.project.use.baseURL })
  const page = await context.newPage()

  await page.goto('/', { waitUntil: 'networkidle' })

  const intro = page.getByTestId('intro-rebrand')
  await expect(intro).toBeVisible({ timeout: 10_000 })
  await expect(intro).toHaveAttribute('role', 'dialog')
  await expect(intro).toHaveAttribute('aria-modal', 'true')

  // Incrément dès le début de la lecture + flag session
  const stored = await page.evaluate(key => localStorage.getItem(key), INTRO_STORAGE_KEY)
  expect(stored).toBe(JSON.stringify({ views: 1 }))
  const sessionFlag = await page.evaluate(key => sessionStorage.getItem(key), INTRO_SESSION_KEY)
  expect(sessionFlag).toBe('1')
  await expect(page.locator('#__nuxt')).toHaveAttribute('inert', '')

  // Pilule « Passer l'animation » visible après 250ms, saute à l'état posé t=5000ms
  const skipBtn = page.getByTestId('intro-skip')
  await expect(skipBtn).toBeVisible({ timeout: 2_000 })
  await skipBtn.click()

  await expect(intro).toHaveAttribute('data-phase', 'settled')
  await expect(skipBtn).toHaveCount(0)
  await expect(intro.locator('p', { hasText: /MÊMES HABITUDES/ })).toBeVisible()
  await expect(intro.getByRole('heading', { name: 'Sestini Pizza devient Mich Pizza' })).toBeVisible()
  await expect(intro.locator('p:not(.sr-only)', { hasText: /Villeneuve-lès-Maguelone/ })).toBeVisible()
  await expect(intro.locator('p:not(.sr-only)', { hasText: /Réouverture début janvier/ })).toBeVisible()

  // Étape 2 : carte dédiée au restaurant Sestini à Mèze
  const nextStepBtn = intro.getByTestId('intro-next-meze')
  await expect(nextStepBtn).toHaveAccessibleName('Et Sestini Pizza ?')
  await nextStepBtn.click()
  await expect(intro.getByTestId('intro-meze')).toBeVisible()
  await expect(intro.locator('.intro-wordmark-sestini')).toHaveClass(/intro-wordmark-sestini--in/)
  await expect(intro.locator('.intro-wordmark-mich')).toHaveClass(/intro-wordmark-mich--out/)
  await expect(intro.getByRole('heading', { name: 'Un restaurant à Mèze' })).toBeVisible()
  await expect(intro.getByTestId('intro-meze')).toContainText(/Sestini vous accueille prochainement dans son restaurant à Mèze/)
  await expect(intro.getByTestId('intro-meze')).toContainText(/pâte à pizza contemporaine/)
  await expect(intro.getByTestId('intro-meze')).toContainText(/début mars 2027/)
  await expect(intro.getByTestId('intro-meze')).toContainText(/sestini-pizza\.fr/)
  await intro.getByTestId('intro-back').click()
  await expect(intro.locator('.intro-wordmark-mich')).toHaveClass(/intro-wordmark-mich--in/)
  await expect(intro.getByRole('heading', { name: 'Sestini Pizza devient Mich Pizza' })).toBeVisible()

  // Fermeture par le CTA .btn-fire
  const ctaBtn = page.getByTestId('intro-cta')
  await expect(ctaBtn).toBeVisible()
  await ctaBtn.click()
  await expect(intro).toHaveCount(0)
  await expect(page.locator('#__nuxt')).not.toHaveAttribute('inert', '')

  // Le bandeau WelcomeModal ne doit pas apparaître après l'intro
  await page.waitForTimeout(500)
  await expect(page.getByRole('region', { name: 'Annonce en cours' })).toHaveCount(0)

  // Ni après navigation SPA (ex. /la-carte puis retour /)
  await page.getByRole('link', { name: 'La carte' }).first().click()
  await expect(page).toHaveURL(/\/la-carte/)
  await page.waitForTimeout(400)
  await expect(page.getByRole('region', { name: 'Annonce en cours' })).toHaveCount(0)

  await page.getByRole('link', { name: /Page d'accueil/i }).click()
  await expect(page).toHaveURL(/\/$/)
  await page.waitForTimeout(400)
  await expect(page.getByRole('region', { name: 'Annonce en cours' })).toHaveCount(0)

  // Le clic explicite « Voir l'annonce » dans le footer reste autorisé
  const reopen = page.getByRole('button', { name: 'Voir l\'annonce' })
  await reopen.scrollIntoViewIfNeeded()
  await reopen.click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.getByRole('button', { name: 'Fermer le message' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)

  await context.close()
})

test('fermeture par croix haut-droite et touche Escape + prefers-reduced-motion', async ({ browser }, testInfo) => {
  const context = await browser.newContext({ baseURL: testInfo.project.use.baseURL })
  const page = await context.newPage()

  // Croix haut-droite
  await page.goto('/', { waitUntil: 'networkidle' })
  const intro = page.getByTestId('intro-rebrand')
  await expect(intro).toBeVisible({ timeout: 10_000 })
  await page.getByTestId('intro-close').click()
  await expect(intro).toHaveCount(0)

  // prefers-reduced-motion : état final posé immédiatement + fermeture Escape
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.reload({ waitUntil: 'networkidle' })
  await expect(intro).toBeVisible({ timeout: 10_000 })
  await expect(intro).toHaveAttribute('data-phase', 'settled')
  await expect(page.getByTestId('intro-skip')).toHaveCount(0)
  await expect(page.getByTestId('intro-cta')).toBeVisible()

  await page.keyboard.press('Escape')
  await expect(intro).toHaveCount(0)

  const stored = await page.evaluate(key => localStorage.getItem(key), INTRO_STORAGE_KEY)
  expect(stored).toBe(JSON.stringify({ views: 2 }))

  await context.close()
})

test('4e visite (views: 3) : l\'intro ne se joue plus et WelcomeModal reprend le relais', async ({ browser }, testInfo) => {
  const context = await browser.newContext({ baseURL: testInfo.project.use.baseURL })
  const page = await context.newPage()
  await page.addInitScript((key) => {
    localStorage.setItem(key, JSON.stringify({ views: 3 }))
  }, INTRO_STORAGE_KEY)

  await page.goto('/', { waitUntil: 'networkidle' })
  await expect(page.getByTestId('intro-rebrand')).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Annonce en cours' })).toBeVisible({ timeout: 15_000 })

  await context.close()
})

test('date expirée (2027-03-16) : l\'intro ne se joue pas', async ({ browser }, testInfo) => {
  const context = await browser.newContext({ baseURL: testInfo.project.use.baseURL })
  const page = await context.newPage()
  await page.clock.setFixedTime(new Date('2027-03-16T00:00:00+01:00'))

  await page.goto('/', { waitUntil: 'networkidle' })
  await expect(page.getByTestId('intro-rebrand')).toHaveCount(0)
  const stored = await page.evaluate(key => localStorage.getItem(key), INTRO_STORAGE_KEY)
  expect(stored).toBeNull()

  await context.close()
})

test('reload dans le même onglet : le bandeau WelcomeModal reste absent après l\'intro', async ({ browser }, testInfo) => {
  const context = await browser.newContext({ baseURL: testInfo.project.use.baseURL })
  const page = await context.newPage()
  await page.addInitScript((key) => {
    if (!localStorage.getItem(key)) {
      localStorage.setItem(key, JSON.stringify({ views: 2 }))
    }
  }, INTRO_STORAGE_KEY)

  await page.goto('/', { waitUntil: 'networkidle' })
  const intro = page.getByTestId('intro-rebrand')
  await expect(intro).toBeVisible({ timeout: 10_000 })
  await page.getByTestId('intro-close').click()
  await expect(intro).toHaveCount(0)

  const stored = await page.evaluate(key => localStorage.getItem(key), INTRO_STORAGE_KEY)
  expect(stored).toBe(JSON.stringify({ views: 3 }))

  // Reload dans le même onglet : views=3 (intro ne rejoue pas) mais session=1 maintient WelcomeModal silencieux
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForTimeout(500)
  await expect(intro).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Annonce en cours' })).toHaveCount(0)

  await context.close()
})

test('accessibilité clavier : focus initial, piège Tab dans le dialog et fermeture Escape', async ({ browser }, testInfo) => {
  const context = await browser.newContext({ baseURL: testInfo.project.use.baseURL })
  const page = await context.newPage()

  await page.goto('/', { waitUntil: 'networkidle' })
  const intro = page.getByTestId('intro-rebrand')
  const closeBtn = page.getByTestId('intro-close')
  const skipBtn = page.getByTestId('intro-skip')
  const ctaBtn = page.getByTestId('intro-cta')
  const nextMezeBtn = page.getByTestId('intro-next-meze')

  await expect(intro).toBeVisible({ timeout: 10_000 })
  await expect(closeBtn).toBeFocused()
  await expect(skipBtn).toBeVisible({ timeout: 2_000 })

  // Pendant l'animation (!isRevealed) : Tab boucle entre Croix et Passer, jamais sur le CTA caché ni hors du dialog
  await page.keyboard.press('Tab')
  await expect(skipBtn).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(closeBtn).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(skipBtn).toBeFocused()

  const activeInsideDuringAnim = await page.evaluate(() => Boolean(document.activeElement?.closest('[data-testid="intro-rebrand"]')))
  expect(activeInsideDuringAnim).toBe(true)

  // Passage à l'état posé : le focus arrive sur le CTA, Tab boucle entre CTA, Étape 2 et Croix dans le dialog
  await skipBtn.click()
  await expect(intro).toHaveAttribute('data-phase', 'settled')
  await expect(ctaBtn).toBeFocused()

  await page.keyboard.press('Tab')
  await expect(nextMezeBtn).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(closeBtn).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(ctaBtn).toBeFocused()

  const activeInsideSettled = await page.evaluate(() => Boolean(document.activeElement?.closest('[data-testid="intro-rebrand"]')))
  expect(activeInsideSettled).toBe(true)

  // Fermeture Escape
  await page.keyboard.press('Escape')
  await expect(intro).toHaveCount(0)

  await context.close()
})
