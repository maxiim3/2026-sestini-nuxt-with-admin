import { randomUUID, webcrypto } from 'node:crypto'
import { realpathSync } from 'node:fs'
import { createRequire } from 'node:module'
import { expect, test } from '@playwright/test'
import playwrightConfig from '../../playwright.config'
import { loginOwner } from './helpers'

const DAY = 86_400_000
const NAME = 'nuxt-session'
// h3 est une dépendance de nuxt-auth-utils : la même version scelle donc les cookies du site
const { sealSession } = createRequire(realpathSync('node_modules/nuxt-auth-utils/package.json'))('h3')
const { env } = playwrightConfig.webServer as { env: Record<string, string> }

test('la session de l’atelier dure 30 jours', async ({ page, request, baseURL }) => {
  await loginOwner(page, request)
  const cookie = (await page.context().cookies()).find(c => c.name === NAME)!
  expect(cookie.httpOnly).toBe(true)
  const days = (cookie.expires * 1000 - Date.now()) / DAY
  expect(days).toBeGreaterThan(29.9)
  expect(days).toBeLessThanOrEqual(30)
  expect((await page.request.get('/api/admin/schedule')).status()).toBe(200)

  const { user } = await (await page.request.get('/api/_auth/session')).json()
  const statusAtAge = async (age: number) => {
    const session = { id: randomUUID(), createdAt: Date.now() - age * DAY, data: { user } }
    const sealed = await sealSession({ context: { sessions: { [NAME]: session } } }, { name: NAME, password: env.NUXT_SESSION_PASSWORD, crypto: webcrypto })
    return (await request.get(`${baseURL}/api/admin/schedule`, { headers: { cookie: `${NAME}=${sealed}` } })).status()
  }
  expect(await statusAtAge(29)).toBe(200)
  expect(await statusAtAge(31)).toBe(401)
})
