import { expect, test } from '@playwright/test'
import { login, loginOwner } from './helpers'

test('un éditeur lit les réglages sans pouvoir les publier', async ({ page, request }) => {
  // Adresse propre à ce passage : la base sert à toute la suite, essais relancés compris
  const email = `reglages-${Date.now()}@sestini.local`
  await loginOwner(page, request)
  expect((await page.request.post('/api/admin/users', { data: { email, role: 'editor' } })).ok()).toBe(true)
  await login(page, request, email)

  await page.goto('/atelier/reglages')
  await expect(page.getByText('Seul un propriétaire peut modifier les réglages.')).toBeVisible()
  await expect(page.getByLabel('Nom court')).toBeDisabled()
  await expect(page.getByRole('switch', { name: 'Avis clients' })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Publier' })).toHaveCount(0)

  // Le serveur refuse aussi une écriture envoyée sans passer par la page
  const res = await page.request.post('/api/admin/operations', {
    data: { title: 'Titre', operations: [{ op: 'setSetting', key: 'site.pitch', value: { title: 'Non' } }] },
  })
  expect(res.status()).toBe(400)
  expect((await res.json()).data.message).toMatch(/propriétaire/)
})
