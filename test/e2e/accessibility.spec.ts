import { expect, type Page, test } from '@playwright/test'
import { loginOwner } from './helpers'

test.use({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true })

const BROWN = 'rgb(128, 57, 32)'
const GOLD = 'rgb(229, 185, 100)'

const skipIntro = (page: Page) => page.addInitScript(() => localStorage.setItem('mich:intro-rebrand:v2', JSON.stringify({ views: 99 })))
const outline = (page: Page) => page.evaluate(() => getComputedStyle(document.activeElement!).outlineColor)

test('le contour de focus se voit sur la crème comme sur le noir', async ({ page }) => {
  await skipIntro(page)
  await page.goto('/', { waitUntil: 'networkidle' })
  await page.keyboard.press('Tab')
  expect(await outline(page)).toBe(GOLD)
  await page.locator('#prod-newsletter-email').focus()
  expect(await outline(page)).toBe(BROWN)
})

test('au clavier, la barre d’appel ne recouvre pas l’élément actif', async ({ page }) => {
  await skipIntro(page)
  await page.goto('/', { waitUntil: 'networkidle' })
  await page.locator('#prod-newsletter-email').focus()
  const select = page.locator('footer select')
  for (let i = 0; i < 40 && !await select.evaluate(el => el === document.activeElement); i++) await page.keyboard.press('Tab')
  await expect(select).toBeFocused()
  await expect.poll(async () => {
    const box = (await select.boundingBox())!
    const bar = (await page.locator('div.fixed.bottom-0').first().boundingBox())!
    return box.y + box.height <= bar.y
  }).toBe(true)
})

test('newsletter : l’erreur est annoncée et reliée au champ', async ({ page }) => {
  await skipIntro(page)
  await page.route('**/api/public/subscribe', route => route.fulfill({ status: 500, json: {} }))
  await page.goto('/', { waitUntil: 'networkidle' })
  const email = page.locator('#prod-newsletter-email')
  await email.fill('client@exemple.fr')
  await email.press('Enter')
  await expect(page.locator('#prod-newsletter-error')).toHaveRole('alert')
  await expect(email).toHaveAttribute('aria-describedby', 'prod-newsletter-error')
  await expect(email).toHaveAttribute('aria-invalid', 'true')
})

test('atelier : rien ne déborde ni n’est coupé sur téléphone, chaque commande a un nom', async ({ page, request }) => {
  await loginOwner(page, request)
  await page.setViewportSize({ width: 320, height: 700 })
  for (const path of ['carte', 'horaires', 'ingredients', 'reglages', 'ia']) {
    await page.goto(`/atelier/${path}`, { waitUntil: 'networkidle' })
    const main = page.locator('main#contenu')
    await expect(main.getByRole('heading').first()).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(320)
    const tooWide = await main.locator('button:visible, input:visible').evaluateAll(els => els
      .filter(el => el.getBoundingClientRect().right > innerWidth && !el.closest('.overflow-x-auto'))
      .map(el => el.outerHTML.slice(0, 200)))
    expect(tooWide, path).toEqual([])
    await expect(main.getByRole('button', { name: /^$/ }), path).toHaveCount(0)
    await expect(main.getByRole('switch', { name: /^$/ }), path).toHaveCount(0)
    await expect(main.getByRole('combobox', { name: /^$/ }), path).toHaveCount(0)
  }
})
