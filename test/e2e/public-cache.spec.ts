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

test('une page introuvable n’est jamais gardée', async ({ request }) => {
  // « /en/nowhere » a la forme d’une page traduite, gardée en cache par défaut
  for (const path of ['/nulle-part', '/en/nowhere', '/es/nada', '/de/llms.txt', '/api/public/seo?type=city&slug=nulle-part']) {
    const res = await request.get(path, { headers: { accept: 'text/html' } })
    expect(res.status(), path).toBe(404)
    expect(res.headers()['vercel-cdn-cache-control'], path).toBe('no-store')
    // Nitro remplace l’en-tête du navigateur par « no-cache » sur ses 404
    expect(res.headers()['cache-control'], path).toMatch(/^no-(store|cache)$/)
  }
})

test('llms.txt suit le cache des pages publiques dans chaque langue, une fois le site ouvert', async ({ request }) => {
  for (const path of ['/llms.txt', '/en/llms.txt', '/es/llms.txt', '/it/llms.txt']) {
    const headers = (await request.get(path)).headers()
    if (process.env.MICH_SITE_LIVE === 'true') {
      expect(headers['vercel-cdn-cache-control'], path).toMatch(/^max-age=\d+|no-store/)
      expect(headers['cache-control'], path).toBe('public, max-age=0, must-revalidate')
      expect(headers['vercel-cache-tag'], path).toBe('site-public')
    }
    else {
      expect(headers['vercel-cdn-cache-control'], path).toBe('no-store')
      expect(headers['cache-control'], path).toBe('no-store')
    }
  }
})

test('les redirections des pages en français seulement ne dépendent ni du cache public ni du visiteur', async ({ request }) => {
  for (const path of ['/en/pignan', '/es/faq', '/it/savoir-faire/']) {
    const res = await request.get(path, { maxRedirects: 0 })
    expect(res.status(), path).toBe(301)
    for (const name of ['cache-control', 'vercel-cdn-cache-control', 'vercel-cache-tag', 'set-cookie']) expect(res.headers()[name], `${path} ${name}`).toBeUndefined()
  }
})
