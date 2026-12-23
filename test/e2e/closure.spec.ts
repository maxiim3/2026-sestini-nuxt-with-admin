import { expect, test } from '@playwright/test'

/** ADR-0001 §5 : pendant une fermeture, aucune page ne propose d'appeler ni d'aller au camion */
const PAGES = [
  '/',
  '/la-carte',
  '/nous-trouver',
  '/pignan',
  '/vic-la-gardiole',
  '/villeneuve-les-maguelone',
  '/faq',
  '/savoir-faire',
  '/montpellier-et-alentours',
]
const ACTIONS = 'a[href^="tel:"], a[href*="google.com/maps"]'

test('fermeture exceptionnelle : ni appel ni itinéraire, puis retour à la normale', async ({ page }) => {
  const api = page.request
  await api.post('/api/auth/magic-link', { data: { email: 'maxiim3@proton.me' } })
  const outbox = await (await api.get('/api/auth/dev-outbox')).json()
  await api.get(outbox[0].text.match(/https?:\/\/\S+/)[0])

  const publish = async (title: string, operation: Record<string, unknown>) => {
    const res = await api.post('/api/admin/operations', { data: { title, operations: [operation] } })
    expect(res.status(), await res.text()).toBe(200)
  }
  const closureId = async () => (await (await api.get('/api/admin/schedule')).json())
    .exceptions.find((e: { note: string | null }) => e.note === 'Fermeture e2e')?.id as string | undefined
  // Date de Paris, comme le serveur ; deux jours pour ne pas dépendre de minuit
  const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' })

  // Sans fermeture, chaque page propose bien ces actions : le test ne peut pas passer à vide
  for (const path of PAGES) {
    await page.goto(path)
    expect(await page.locator(ACTIONS).count(), path).toBeGreaterThan(0)
  }

  await publish('Fermeture e2e', { op: 'create', entity: 'scheduleException', data: { kind: 'closed', startsOn: day(0), endsOn: day(1), note: 'Fermeture e2e' } })
  try {
    for (const path of PAGES) {
      await page.goto(path)
      await expect(page.locator(ACTIONS), path).toHaveCount(0)
    }
  }
  finally {
    await publish('Fin de fermeture e2e', { op: 'delete', entity: 'scheduleException', id: await closureId() })
  }

  await page.goto('/')
  await expect(page.locator(ACTIONS).first()).toBeAttached()
})
