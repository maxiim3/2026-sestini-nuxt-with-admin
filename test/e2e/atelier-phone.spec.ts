import { expect, type Page, test } from '@playwright/test'
import { loginOwner } from './helpers'

test.describe.configure({ mode: 'serial' })
test.use({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true })

test.beforeEach(async ({ page, request }) => {
  await loginOwner(page, request)
})

const operations = async (page: Page, title: string, ops: unknown[], mode = 'publish') => {
  const res = await page.request.post('/api/admin/operations', { data: { title, operations: ops, mode } })
  expect(res.status(), await res.text()).toBe(200)
  return res.json()
}
const site = async (page: Page) => (await page.request.get('/api/public/site')).json()
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date())
const noSideScroll = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)

test('accueil vide, puis erreur de chargement avec nouvel essai', async ({ page }) => {
  await expect(page.getByText('Rien à valider.')).toBeVisible()
  await expect(page.getByText('Aucun changement publié')).toBeVisible()
  await noSideScroll(page)

  await page.route('**/api/admin/home', route => route.fulfill({ status: 500, json: { statusMessage: 'Base injoignable' } }))
  await page.reload()
  await expect(page.getByText('Chargement impossible')).toBeVisible()
  await page.unroute('**/api/admin/home')
  await page.getByRole('button', { name: 'Réessayer' }).click()
  await expect(page.getByText('Rien à valider.')).toBeVisible()
})

test('relire un brouillon, le publier après confirmation, puis l’annuler', async ({ page }) => {
  const before = (await site(page)).settings['site.contact'].company
  await operations(page, 'Nouvelle société', [{ op: 'setSetting', key: 'site.contact', value: { company: 'EI Téléphone' } }], 'draft')
  await page.reload()

  const card = page.getByLabel('Nouvelle société')
  await expect(card.getByText('Votre accord est nécessaire')).toBeVisible()
  await expect(card.locator('del')).toHaveText(before)
  await expect(card.getByText('EI Téléphone')).toBeVisible()
  await noSideScroll(page)

  // « Annuler » dans la confirmation ne publie rien
  await card.getByRole('button', { name: 'Publier' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Annuler' }).click()
  expect((await site(page)).settings['site.contact'].company).toBe(before)

  await card.getByRole('button', { name: 'Publier' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Publier maintenant' }).click()
  await expect(page.getByText('Brouillon publié').first()).toBeVisible()
  expect((await site(page)).settings['site.contact'].company).toBe('EI Téléphone')

  await page.getByRole('button', { name: 'Annuler ce changement' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Annuler le changement' }).click()
  await expect(page.getByText('Changement annulé').first()).toBeVisible()
  expect((await site(page)).settings['site.contact'].company).toBe(before)
})

test('un brouillon périmé ne propose plus que le rejet', async ({ page }) => {
  const price = (priceCents: number) => [{ op: 'update', entity: 'pizza', id: 'la-margherita', data: { priceCents } }]
  await operations(page, 'Prix périmé', price(1250), 'draft')
  await operations(page, 'Aller', price(1300))
  await page.goto('/atelier/brouillons')
  const card = page.getByLabel('Prix périmé')
  await expect(card.getByText('n\'est plus publiable')).toBeVisible()
  await expect(card.getByRole('button', { name: 'Publier' })).toHaveCount(0)
  await card.getByRole('button', { name: 'Rejeter' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Rejeter le brouillon' }).click()
  await expect(page.getByText('Aucun brouillon à valider.')).toBeVisible()
  await page.getByRole('tab', { name: 'Rejetés' }).click()
  await expect(page.getByLabel('Prix périmé')).toBeVisible()
  await operations(page, 'Retour', price(1150))
})

test('la liste s’affiche sans attendre la relecture, et rien ne se publie avant elle', async ({ page }) => {
  await operations(page, 'Phrase A', [{ op: 'setSetting', key: 'site.pitch', value: { title: 'A' } }], 'draft')
  await operations(page, 'Phrase B', [{ op: 'setSetting', key: 'site.pitch', value: { title: 'B' } }], 'draft')
  // Chaque relecture attend le feu vert du test ; la première échoue (400 : un 500 est réessayé tout seul)
  let release = () => {}
  const green = new Promise<void>(resolve => release = resolve)
  let asked = 0
  await page.route('**/api/admin/changesets/review?*', async (route) => {
    const first = asked++ === 0
    await green
    return first ? route.fulfill({ status: 400, json: { statusMessage: 'Base injoignable' } }) : route.continue()
  })
  await page.goto('/atelier/brouillons')
  const cards = [page.getByLabel('Phrase A'), page.getByLabel('Phrase B')]
  for (const card of cards) await expect(card.getByRole('button', { name: 'Publier' })).toBeDisabled()
  expect(asked).toBe(1)

  release()
  await page.getByRole('button', { name: 'Réessayer' }).click()
  for (const card of cards) await expect(card.getByRole('button', { name: 'Publier' })).toBeEnabled()

  // Publier l'un périme l'autre, qui est relu aussitôt
  await cards[0]!.getByRole('button', { name: 'Publier' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Publier maintenant' }).click()
  await expect(cards[1]!.getByText('n\'est plus publiable')).toBeVisible()
  await cards[1]!.getByRole('button', { name: 'Rejeter' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Rejeter le brouillon' }).click()
  await expect(page.getByText('Aucun brouillon à valider.')).toBeVisible()
})

test('fermer ce soir puis rouvrir', async ({ page }) => {
  // Saison d'un jour, ouverte toute la journée : le test passe quels que soient le jour et l'heure
  const locationId = (await site(page)).locations[0].id
  const slots = [1, 2, 3, 4, 5, 6, 7].map(weekday => ({ weekday, locationId, opensAt: '00:00', closesAt: '23:59' }))
  const { created } = await operations(page, 'Service du jour', [
    { op: 'create', entity: 'season', ref: '$s', data: { slug: 'service-e2e', name: 'Service e2e', startsOn: today(), endsOn: today(), priority: 100 } },
    { op: 'setScheduleSlots', seasonId: '$s', slots },
  ])
  await page.reload()

  await page.getByRole('button', { name: 'Fermer ce soir' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Retour' }).click()
  expect((await site(page)).tonight.today.open).toBe(true)

  await page.getByRole('button', { name: 'Fermer ce soir' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Fermer ce soir' }).click()
  await expect(page.getByRole('button', { name: 'Rouvrir ce soir' })).toBeVisible()
  expect((await site(page)).closure.title).toMatch(/Fermé aujourd/)

  await page.getByRole('button', { name: 'Rouvrir ce soir' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Rouvrir ce soir' }).click()
  await expect(page.getByText('Réouverture publiée').first()).toBeVisible()
  expect((await site(page)).tonight.today).toMatchObject({ open: true, opensAt: '00:00' })
  await operations(page, 'Fin du test', [{ op: 'archive', entity: 'season', id: created.$s }])
})

test('annuler une création depuis l’historique', async ({ page }) => {
  await operations(page, 'Boisson de test', [{ op: 'create', entity: 'drink', data: { name: 'Limonade e2e', priceCents: 300 } }])
  await page.goto('/atelier/historique')
  await page.getByRole('button', { name: /Annuler la création.*Limonade e2e/ }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Annuler la création' }).click()
  await expect(page.getByText('Publié').first()).toBeVisible()
  expect((await site(page)).drinks.some((d: { name: string }) => d.name === 'Limonade e2e')).toBe(false)
  await noSideScroll(page)
})

test('toutes les pages restent accessibles sous « Avancé »', async ({ page }) => {
  await page.getByRole('button', { name: /sidebar|menu|ouvrir/i }).first().click()
  const nav = page.getByRole('dialog')
  await expect(nav.getByRole('link', { name: 'La carte' })).toHaveCount(0)
  await nav.getByRole('button', { name: 'Avancé' }).click()
  await nav.getByRole('link', { name: 'La carte' }).click()
  await expect(page).toHaveURL(/\/atelier\/carte$/)

  for (const path of ['vue-ensemble', 'carte', 'pizza-du-moment', 'ingredients', 'boissons', 'horaires', 'messages', 'abonnes', 'impression', 'brouillons', 'historique', 'ia', 'sauvegarde', 'reglages']) {
    await page.goto(`/atelier/${path}`)
    await expect(page, path).toHaveURL(new RegExp(`/atelier/${path}$`))
    await expect(page.locator('h1').first(), path).toBeVisible()
  }
})
