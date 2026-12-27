import { type ChildProcess, spawn } from 'node:child_process'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { expect, test } from '@playwright/test'

const PORT = Number(process.env.E2E_PORT || 3456) + 1
const SITE = `http://localhost:${PORT}`

let database: Server | undefined
let site: ChildProcess | undefined

async function startSite(databaseUrl: string) {
  site = spawn(process.execPath, ['.output/server/index.mjs'], {
    env: { ...process.env, PORT: String(PORT), NUXT_DB_URL: databaseUrl, NUXT_SESSION_PASSWORD: 'e2e-session-password-at-least-32-characters' },
    stdio: 'ignore',
  })
  await expect.poll(() => fetch(`${SITE}/favicon.svg`).then(r => r.status, () => 0), { timeout: 15_000 }).toBe(200)
}

test.afterEach(async () => {
  if (site && site.exitCode === null) {
    const exited = new Promise(resolve => site!.once('exit', resolve))
    site.kill('SIGKILL')
    await exited
  }
  database?.closeAllConnections()
  database?.close()
  site = database = undefined
})

async function expectUnavailable(path: string) {
  const start = Date.now()
  const res = await fetch(SITE + path, { headers: { accept: 'text/html' } })
  await res.text()
  expect(res.status, path).toBe(503)
  expect(res.headers.get('vercel-cdn-cache-control'), path).toBe('no-store')
  expect(res.headers.get('cache-control'), path).toBe('no-store')
  return Date.now() - start
}

const PATHS = ['/', '/pignan', '/la-carte', '/en/menu', '/faq', '/api/public/site', '/api/public/seo', '/api/public/widget']

test('base injoignable : 503 jamais gardée en cache', async () => {
  await startSite('http://127.0.0.1:1')
  for (const path of PATHS) await expectUnavailable(path)
})

test('base muette : 503 après cinq secondes environ', async () => {
  test.setTimeout(120_000)
  database = createServer(() => {})
  await new Promise<void>(resolve => database!.listen(0, '127.0.0.1', resolve))
  await startSite(`http://127.0.0.1:${(database.address() as AddressInfo).port}`)
  for (const path of PATHS) expect(await expectUnavailable(path), path).toBeLessThan(8_000)
})
