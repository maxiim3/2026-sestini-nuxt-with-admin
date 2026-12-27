import { expect, type Page, test } from '@playwright/test'
import { loginOwner } from './helpers'

test.describe.configure({ mode: 'serial' })
test.beforeEach(async ({ page, request }) => {
  await loginOwner(page, request)
})

const warning = (page: Page) => page.getByRole('dialog', { name: 'Quitter sans enregistrer ?' })
const draftsLink = (page: Page) => page.getByRole('main').getByRole('link', { name: /brouillon/i })
const shortName = (page: Page) => page.getByLabel('Nom court')
const menuLink = (page: Page) => page.getByRole('link', { name: 'La carte', exact: true })

/** Ferme l'onglet comme le ferait le gérant ; rend le type d'alerte du navigateur, ou null */
async function closeTab(page: Page) {
  const dialog = page.waitForEvent('dialog', { timeout: 2000 }).catch(() => null)
  await page.close({ runBeforeUnload: true })
  const shown = await dialog
  await shown?.accept()
  return shown?.type() ?? null
}

/** Rejette le seul brouillon en attente */
async function rejectDraft(page: Page) {
  await page.getByRole('button', { name: 'Rejeter' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Rejeter le brouillon' }).click()
  await expect(draftsLink(page)).toHaveAccessibleName('Aucun brouillon')
}

/** Ouvre la page depuis l'accueil, pour que « Précédent » reste dans l'atelier */
async function visit(page: Page, path: string) {
  await page.goto('/atelier')
  await page.getByRole('button', { name: 'Avancé' }).click()
  await page.locator(`nav a[href="/atelier/${path}"]`).click()
  await expect(page).toHaveURL(new RegExp(`/atelier/${path}$`))
}

test('réglages : un lien demande confirmation, rester garde la saisie, quitter l’abandonne', async ({ page }) => {
  await page.goto('/atelier/reglages')
  const before = await shortName(page).inputValue()
  await shortName(page).fill('Saisie perdue')

  await menuLink(page).click()
  await warning(page).getByRole('button', { name: 'Rester sur la page' }).click()
  await expect(warning(page)).toBeHidden()
  await expect(page).toHaveURL(/\/reglages$/)
  await expect(shortName(page)).toHaveValue('Saisie perdue')

  // Se déconnecter perd aussi la saisie : rester garde la session
  await page.getByRole('button', { name: 'Se déconnecter' }).click()
  await page.keyboard.press('Escape')
  await expect(warning(page)).toBeHidden()
  expect((await page.request.get('/api/admin/settings')).status()).toBe(200)

  await menuLink(page).click()
  await warning(page).getByRole('button', { name: 'Quitter sans enregistrer' }).click()
  await expect(page).toHaveURL(/\/carte$/)

  // Une saisie remise à sa valeur d'origine n'est plus une modification
  await page.goto('/atelier/reglages')
  await expect(shortName(page)).toHaveValue(before)
  await shortName(page).fill('Autre')
  await shortName(page).fill(before)
  await menuLink(page).click()
  await expect(page).toHaveURL(/\/carte$/)
})

test('fermer l’onglet n’alerte qu’en cas de modification', async ({ page, context }) => {
  await page.goto('/atelier/reglages')
  // Le navigateur n'alerte qu'après un vrai geste
  await shortName(page).click()
  await shortName(page).fill('Saisie perdue')
  expect(await closeTab(page)).toBe('beforeunload')

  const clean = await context.newPage()
  await clean.goto('/atelier/reglages')
  await shortName(clean).click()
  expect(await closeTab(clean)).toBeNull()
})

test('brouillon enregistré : plus d’alerte, et l’en-tête compte et ouvre les brouillons', async ({ page }) => {
  await page.goto('/atelier/reglages')
  await expect(draftsLink(page)).toHaveAccessibleName('Aucun brouillon')
  await shortName(page).fill('Mich Brouillon')
  await page.getByRole('button', { name: 'Enregistrer en brouillon' }).click()
  await expect(draftsLink(page)).toHaveAccessibleName('1 brouillon en attente')
  await draftsLink(page).click()
  await expect(page).toHaveURL(/\/brouillons$/)
  await rejectDraft(page)
})

test('horaires : la semaine modifiée alerte, puis plus rien une fois enregistrée', async ({ page }) => {
  await page.goto('/atelier/horaires')
  await page.getByRole('main').getByRole('switch').first().click()
  await menuLink(page).click()
  await warning(page).getByRole('button', { name: 'Rester sur la page' }).click()
  await page.getByRole('button', { name: 'Enregistrer en brouillon' }).click()
  await expect(draftsLink(page)).toHaveAccessibleName('1 brouillon en attente')
  await draftsLink(page).click()
  await expect(page).toHaveURL(/\/brouillons$/)
  await rejectDraft(page)
})

// Chaque formulaire en panneau : ouvrir puis revenir en arrière n'alerte pas, saisir puis revenir alerte
const PANELS: { path: string, open: (page: Page) => Promise<void>, field: string }[] = [
  { path: 'carte', open: page => page.locator('li', { hasText: 'La Margherita' }).getByRole('button', { name: 'Modifier' }).click(), field: 'Nom' },
  { path: 'carte', open: page => page.getByRole('button', { name: /nouvelle carte/i }).click(), field: 'Nom de la carte' },
  { path: 'ingredients', open: page => page.getByRole('button', { name: 'Nouvel ingrédient' }).click(), field: 'Nom' },
  { path: 'boissons', open: page => page.getByRole('button', { name: /^Modifier/ }).first().click(), field: 'Nom' },
  { path: 'messages', open: page => page.getByRole('button', { name: 'Vacances' }).click(), field: 'Titre' },
  { path: 'pizza-du-moment', open: page => page.getByRole('button', { name: 'Nouvelle pizza du moment' }).first().click(), field: 'Titre' },
  { path: 'horaires', open: page => page.getByRole('button', { name: /nouvelle saison/i }).first().click(), field: 'Nom' },
]
for (const { path, open, field } of PANELS) {
  test(`${path} (${field}) : « Précédent » alerte seulement après une saisie`, async ({ page }) => {
    await visit(page, path)
    await open(page)
    const input = page.getByRole('dialog').getByLabel(field, { exact: false }).first()
    await expect(input).toBeVisible()
    await page.goBack()
    await expect(page).toHaveURL(/\/atelier$/)

    await visit(page, path)
    await open(page)
    await input.fill('Saisie e2e')
    await page.goBack()
    await warning(page).getByRole('button', { name: 'Rester sur la page' }).click()
    await expect(page).toHaveURL(new RegExp(`/${path}$`))
    await expect(input).toHaveValue('Saisie e2e')

    await page.goBack()
    await warning(page).getByRole('button', { name: 'Quitter sans enregistrer' }).click()
    await expect(page).toHaveURL(/\/atelier$/)
  })
}

test('pizza publiée depuis son panneau : quitter la page n’alerte plus', async ({ page }) => {
  await visit(page, 'carte')
  await page.locator('li', { hasText: 'La Margherita' }).getByRole('button', { name: 'Modifier' }).click()
  const label = page.getByLabel('Libellé de la base')
  const before = await label.inputValue()
  for (const value of ['Sauce e2e', before]) {
    await label.fill(value)
    await page.getByRole('button', { name: 'Publier' }).click()
    await expect(label).toBeHidden()
    if (value !== before) await page.locator('li', { hasText: 'La Margherita' }).getByRole('button', { name: 'Modifier' }).click()
  }
  await page.goBack()
  await expect(page).toHaveURL(/\/atelier$/)
})

test.describe('téléphone', () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true })

  test('l’en-tête mène aux brouillons, et alerte avant de quitter une saisie', async ({ page }) => {
    await page.goto('/atelier/reglages')
    await shortName(page).fill('Saisie perdue')
    await draftsLink(page).click()
    await warning(page).getByRole('button', { name: 'Quitter sans enregistrer' }).click()
    await expect(page).toHaveURL(/\/brouillons$/)
  })
})
