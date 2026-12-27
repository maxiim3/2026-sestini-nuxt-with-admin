import { randomUUID, webcrypto } from 'node:crypto'
import { realpathSync } from 'node:fs'
import { createRequire } from 'node:module'
import { expect, test } from '@playwright/test'
import playwrightConfig from '../../playwright.config'
import { login, loginOwner } from './helpers'

const DAY = 86_400_000
const NAME = 'nuxt-session'
// h3 est une dépendance de nuxt-auth-utils : la même version scelle donc les cookies du site
const { sealSession } = createRequire(realpathSync('node_modules/nuxt-auth-utils/package.json'))('h3')
const { env } = playwrightConfig.webServer as { env: Record<string, string> }

async function sealAged(age: number, data: object) {
  const session = { id: randomUUID(), createdAt: Date.now() - age * DAY, data }
  return sealSession({ context: { sessions: { [NAME]: session } } }, { name: NAME, password: env.NUXT_SESSION_PASSWORD, crypto: webcrypto }) as Promise<string>
}

test('la session de l’atelier dure 30 jours à partir de la connexion', async ({ page, request, baseURL }) => {
  // Compte à part : le propriétaire a déjà épuisé ses liens de connexion dans les autres tests
  const email = 'session@sestini.local'
  await loginOwner(page, request)
  await page.request.post('/api/admin/users', { data: { email } })

  // Un cookie anonyme, posé par une visite il y a 25 jours, ne doit pas raccourcir la session
  await page.context().addCookies([{ name: NAME, value: await sealAged(25, {}), url: baseURL! }])
  await login(page, request, email)
  const cookie = (await page.context().cookies()).find(c => c.name === NAME)!
  expect(cookie.httpOnly).toBe(true)
  const days = (cookie.expires * 1000 - Date.now()) / DAY
  expect(days).toBeGreaterThan(29.9)
  expect(days).toBeLessThanOrEqual(30)
  expect((await page.request.get('/api/admin/schedule')).status()).toBe(200)

  const { user } = await (await page.request.get('/api/_auth/session')).json()
  const statusAtAge = async (age: number) => {
    const cookie = `${NAME}=${await sealAged(age, { user })}`
    return (await request.get(`${baseURL}/api/admin/schedule`, { headers: { cookie } })).status()
  }
  expect(await statusAtAge(29)).toBe(200)
  expect(await statusAtAge(31)).toBe(401)
})
