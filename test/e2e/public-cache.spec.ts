import { expect, test } from '@playwright/test'
import { loginOwner, OWNER } from './helpers'

test('les pages publiques se gardent en cache, pas l’atelier', async ({ request }) => {
  for (const path of ['/', '/la-carte', '/pignan', '/en/menu', '/api/public/site', '/api/public/seo', '/api/public/widget']) {
    const headers = (await request.get(path)).headers()
    // « no-store » dans les dix dernières secondes de la journée
    expect(headers['vercel-cdn-cache-control'], path).toMatch(/^max-age=\d+|no-store/)
    expect(headers['cache-control'], path).toBe('public, max-age=0, must-revalidate')
    expect(headers['vercel-cache-tag'], path).toBe('site-public')
    // Vercel ne garde jamais une réponse qui pose un cookie
    expect(headers['set-cookie'], path).toBeUndefined()
  }
  expect((await request.get('/atelier')).headers()['cache-control']).toBe('no-store')
})

test('une page demandée sans rendu serveur n’est jamais gardée', async ({ request }) => {
  for (const path of ['/', '/pignan', '/en/menu']) {
    const headers = (await request.get(path, { headers: { 'x-nuxt-no-ssr': '1' } })).headers()
    expect(headers['vercel-cdn-cache-control'], path).toBe('no-store')
    expect(headers['cache-control'], path).toBe('no-store')
  }
})

test('une personne connectée reçoit la même page publique que tout le monde', async ({ page, request }) => {
  await loginOwner(page, request)
  for (const path of ['/', '/la-carte', '/en/menu']) {
    const res = await page.request.get(path)
    expect(res.headers()['set-cookie'], path).toBeUndefined()
    const html = await res.text()
    expect(html, path).not.toContain(OWNER)
    expect(html, path).not.toContain('nuxt-session')
  }
})
