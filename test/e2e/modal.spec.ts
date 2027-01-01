import { expect, test } from '@playwright/test'
import { loginOwner } from './helpers'

test('annonce : ses boutons mènent quelque part dans chaque langue', async ({ page, request }) => {
  await loginOwner(page, request)
  const publish = async (operation: Record<string, unknown>) => {
    const res = await page.request.post('/api/admin/operations', { data: { title: 'Annonce e2e', operations: [operation] } })
    expect(res.status(), await res.text()).toBe(200)
  }
  const ctas = [
    { label: 'Carte', href: '/la-carte' },
    { label: 'Questions', href: '/faq?source=annonce' },
    { label: 'Pignan', href: '/pignan' },
    { label: 'Appeler', href: 'tel:+33788529178' },
  ]
  await publish({ op: 'create', entity: 'modalMessage', data: { kind: 'info', title: 'Annonce e2e', body: 'Essai', ctas, priority: 1000 } })
  const { modal } = await (await request.get('/api/public/site')).json()
  try {
    expect(modal.title).toBe('Annonce e2e')
    await page.addInitScript(() => localStorage.setItem('mich:intro-rebrand:v2', JSON.stringify({ views: 99 })))
    for (const [home, menu, banner, more] of [
      ['/', '/la-carte', 'Annonce en cours', 'En savoir plus'],
      ['/en', '/en/menu', 'Current announcement', 'Find out more'],
      ['/es', '/es/carta', 'Anuncio en curso', 'Más información'],
      ['/it', '/it/menu', 'Annuncio in corso', 'Scopri di più'],
    ] as const) {
      await page.goto(home, { waitUntil: 'networkidle' })
      await page.getByRole('region', { name: banner }).getByRole('button', { name: more }).click()
      for (const [i, href] of [menu, '/faq?source=annonce', '/pignan', 'tel:+33788529178'].entries()) {
        const button = page.getByRole('dialog').getByText(ctas[i]!.label, { exact: true })
        await expect(button, `${home} ${href}`).toHaveAttribute('href', href)
      }
    }
    await page.getByRole('dialog').getByText('Questions', { exact: true }).click()
    await expect(page).toHaveURL(/\/faq\?source=annonce$/)
    await expect(page.locator('html')).toHaveAttribute('lang', /^fr/)
  }
  finally {
    await publish({ op: 'delete', entity: 'modalMessage', id: modal.id })
  }
})
