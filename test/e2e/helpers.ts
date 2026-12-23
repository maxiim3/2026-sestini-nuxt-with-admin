import { existsSync } from 'node:fs'
import { expect, type APIRequestContext, type Page } from '@playwright/test'

export const OWNER = 'maxiim3@proton.me'
// .data/e2e est vidé à chaque lancement : la session ne survit pas à la base qui l'a créée
const STATE = '.data/e2e/owner-session.json'

export async function login(page: Page, request: APIRequestContext, email: string) {
  expect((await page.request.post('/api/auth/magic-link', { data: { email } })).status()).toBe(200)
  const outbox = await (await request.get('/api/auth/dev-outbox')).json() as { to: string, text: string }[]
  await page.goto(outbox.find(m => m.to === email)!.text.match(/https?:\/\/\S+/)![0])
  await expect(page).toHaveURL(/\/atelier$/)
}

/** Session propriétaire partagée entre les fichiers : les liens de connexion sont limités à 3 par quart d'heure */
export async function loginOwner(page: Page, request: APIRequestContext) {
  if (existsSync(STATE)) {
    const { cookies } = JSON.parse(await (await import('node:fs/promises')).readFile(STATE, 'utf8'))
    await page.context().addCookies(cookies)
    await page.goto('/atelier')
    return
  }
  await login(page, request, OWNER)
  await page.context().storageState({ path: STATE })
}

export async function createToken(page: Page, scopes: string[]) {
  const res = await page.request.post('/api/admin/tokens', { data: { name: 'e2e', scopes, expiresInDays: 1 } })
  return (await res.json()).token as string
}
