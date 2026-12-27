import { expect, test } from '@playwright/test'

test.describe.configure({ mode: 'serial' })

test('l’atelier refuse l’accès sans session', async ({ page, request }) => {
  await page.goto('/atelier/carte')
  await expect(page).toHaveURL(/\/atelier\/connexion/)
  expect((await request.get('/api/admin/pizzas')).status()).toBe(401)
  expect((await request.post('/mcp', { data: {} })).status()).toBe(401)
})

test('connexion par lien magique puis modification publiée sur le site', async ({ page, request }) => {
  await page.goto('/atelier/connexion')
  await page.waitForLoadState('networkidle')
  await page.getByPlaceholder('vous@exemple.fr').fill('maxiim3@proton.me')
  await page.getByRole('button', { name: /recevoir un lien/i }).click()
  await expect(page.getByText('Vérifiez votre boîte mail')).toBeVisible()

  const outbox = await (await request.get('/api/auth/dev-outbox')).json()
  const link = outbox[0].text.match(/https?:\/\/\S+/)[0]
  await page.goto(link)
  await expect(page).toHaveURL(/\/atelier$/)
  await expect(page.getByRole('heading', { name: 'À valider' })).toBeVisible()
  await page.goto('/atelier/vue-ensemble')
  await expect(page.getByText('Carte active')).toBeVisible()

  await page.goto('/atelier/carte')
  await page.locator('li', { hasText: 'La Margherita' }).getByRole('button', { name: 'Modifier' }).click()
  const price = page.getByRole('spinbutton').first()
  await price.fill('12')
  await price.press('Tab')

  // Teste l'auto-complétion combobox des ingrédients (existant + création à la volée)
  const avantInput = page.getByRole('combobox', { name: 'Avant cuisson' })
  await avantInput.click()
  await avantInput.fill('Champ')
  const champOption = page.getByRole('option', { name: /champignons/i }).first()
  await expect(champOption).toBeVisible()
  await champOption.click()

  await avantInput.fill('Piment doux')
  const createOption = page.getByRole('option', { name: /Créer « Piment doux »/i })
  await expect(createOption).toBeVisible()
  await createOption.click()

  await page.getByRole('button', { name: 'Publier' }).click()
  await expect(page.getByText('Publié').first()).toBeVisible()

  const site = await (await request.get('/api/public/site')).json()
  const margherita = site.menu.sections[0].pizzas.find((p: { slug: string }) => p.slug === 'la-margherita')
  expect(margherita.priceCents).toBe(1200)
  const avantNames = margherita.avant.map((i: { name: string }) => i.name)
  expect(avantNames).toContain('Piment doux')
  expect(avantNames.some((name: string) => /champignons/i.test(name))).toBe(true)

  // Vérifie les pages admin Messages, Réglages (Identité & Marque) et Abonnés + export CSV
  await page.goto('/atelier/messages')
  await expect(page.getByRole('heading', { name: 'Messages', exact: true })).toBeVisible()

  await page.goto('/atelier/reglages')
  await expect(page.getByText('Identité & Marque')).toBeVisible()

  // Une valeur invalide bloque la publication ; une valeur correcte arrive sur le site
  await page.getByLabel('Téléphone').fill('07 88')
  await expect(page.getByText('Téléphone : numéro de téléphone attendu')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Publier' })).toBeDisabled()
  await page.getByLabel('Téléphone').fill('07 88 52 91 78')
  await page.getByLabel('Nom court').fill('Mich Test')
  await page.getByRole('button', { name: 'Publier' }).click()
  await expect(page.getByText('Tout est à jour.')).toBeVisible()
  const { settings } = await (await request.get('/api/public/site')).json()
  expect(settings['site.brand']).toEqual({ name: 'Mich Pizza', shortName: 'Mich Test', tagline: 'La pizza au feu de bois' })

  const subRes = await request.post('/api/public/subscribe', {
    data: { email: 'test-e2e@sestini.local', source: 'e2e' },
  })
  expect(subRes.status()).toBe(200)

  await page.goto('/atelier/abonnes')
  await expect(page.getByText('test-e2e@sestini.local')).toBeVisible()
  const csvRes = await page.request.get('/api/admin/subscribers?format=csv')
  expect(csvRes.status()).toBe(200)
  expect(await csvRes.text()).toContain('test-e2e@sestini.local')
})

test('un agent se connecte au serveur MCP ; retirer son propriétaire coupe tout', async ({ page, request, browser, baseURL }) => {
  const login = async (target: typeof page, email: string) => {
    expect((await target.request.post('/api/auth/magic-link', { data: { email } })).status()).toBe(200)
    const outbox = await (await request.get('/api/auth/dev-outbox')).json() as { to: string, text: string }[]
    await target.goto(outbox.find(m => m.to === email)!.text.match(/https?:\/\/\S+/)![0])
    await expect(target).toHaveURL(/\/atelier$/)
  }
  const tool = async (token: string, name: string, args: Record<string, unknown> = {}) => {
    const res = await request.post('/mcp', {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json, text/event-stream' },
      data: { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } },
    })
    if (res.status() !== 200) return { status: res.status(), text: '' }
    const raw = await res.text()
    const body = JSON.parse(raw.startsWith('{') ? raw : raw.split('\n').find(l => l.startsWith('data:'))!.slice(5))
    return { status: 200, text: String(body.result?.content?.[0]?.text ?? JSON.stringify(body)) }
  }

  await login(page, 'maxiim3@proton.me')
  const created = await page.request.post('/api/admin/tokens', { data: { name: 'e2e', scopes: ['write', 'publish'], expiresInDays: 1 } })
  const { token } = await created.json()
  expect(token).toMatch(/^mich_/)

  const overview = JSON.parse((await tool(token, 'site_overview')).text)
  expect(overview).toMatchObject({ access: { canPublish: true }, brand: { name: 'Mich Pizza' } })
  expect((await tool(token, 'upsert_pizza', { idOrSlug: 'la-margherita', prix: 3 })).text).toMatch(/prix/)

  const routine = JSON.parse((await tool(token, 'upsert_pizza', { idOrSlug: 'la-margherita', priceEuros: 13, publish: true })).text)
  expect(routine.status).toBe('published')
  const undone = JSON.parse((await tool(token, 'undo_change', { changesetId: routine.changesetId, publish: true })).text)
  expect(undone.status).toBe('published')

  const sensitive = JSON.parse((await tool(token, 'apply_operations', { title: 'Nouvelle société', operations: [{ op: 'setSetting', key: 'site.contact', value: { company: 'EI Test' } }], publish: true })).text)
  expect(sensitive.status).toBe('draft')
  expect((await tool(token, 'decide_draft', { changesetId: sensitive.changesetId, action: 'publish' })).text).toMatch(/validation humaine/)

  // Le propriétaire valide dans l'atelier : seule la société change, le téléphone reste
  await page.goto('/atelier/brouillons')
  await expect(page.getByText('Votre accord est nécessaire')).toBeVisible()
  await page.getByRole('button', { name: 'Publier' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Publier maintenant' }).click()
  await expect(page.getByText('Brouillon publié').first()).toBeVisible()
  const { settings } = await (await request.get('/api/public/site')).json()
  expect(settings['site.contact']).toMatchObject({ company: 'EI Test', phone: '07 88 52 91 78' })

  // Un éditeur ne crée pas de jeton de publication ; une fois retiré, il perd session et jetons
  const email = 'editeur@sestini.local'
  await page.request.post('/api/admin/users', { data: { email, name: 'Éditeur', role: 'editor' } })
  const context = await browser.newContext({ baseURL })
  const editor = await context.newPage()
  await login(editor, email)
  expect((await editor.request.post('/api/admin/tokens', { data: { name: 'x', scopes: ['publish'] } })).status()).toBe(403)
  const own = await (await editor.request.post('/api/admin/tokens', { data: { name: 'x', scopes: ['write'] } })).json()
  expect((await tool(own.token, 'site_overview')).status).toBe(200)

  await page.goto('/atelier/reglages')
  await page.getByRole('button', { name: 'Retirer l\'accès de Éditeur' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Retirer l\'accès' }).click()
  await expect(page.getByText('Accès retiré').first()).toBeVisible()
  expect((await tool(own.token, 'site_overview')).status).toBe(401)
  expect((await editor.request.get('/api/admin/pizzas')).status()).toBe(401)
  await editor.goto('/atelier')
  await expect(editor).toHaveURL(/\/atelier\/connexion/)
  await context.close()
})
