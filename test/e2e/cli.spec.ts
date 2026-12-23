import { execFile } from 'node:child_process'
import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { createToken, loginOwner } from './helpers'

test.describe.configure({ mode: 'serial' })

// PNG 1 × 1 valide
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')

let owner = ''
let writer = ''
let reader = ''
let dir = ''
let url = ''

test.beforeAll(async ({ browser, request, baseURL }) => {
  const page = await browser.newPage({ baseURL })
  await loginOwner(page, request)
  owner = await createToken(page, ['read', 'write', 'publish'])
  writer = await createToken(page, ['read', 'write'])
  reader = await createToken(page, ['read'])
  await page.close()
  dir = await mkdtemp(join(tmpdir(), 'mich-cli-'))
  url = `${baseURL}/mcp`
})

/** Lance la vraie commande dans un processus séparé ; vérifie au passage qu'aucun jeton ne s'affiche */
async function mich(args: string[], { token = owner, stdin = '', env = {} }: { token?: string, stdin?: string, env?: Record<string, string> } = {}) {
  const result = await new Promise<{ code: number, out: string, err: string }>((resolve) => {
    const child = execFile(process.execPath, ['scripts/mich.mjs', ...args], { env: { PATH: process.env.PATH, MICH_MCP_URL: url, MICH_MCP_TOKEN: token, ...env } as NodeJS.ProcessEnv }, (error, out, err) => {
      resolve({ code: error ? Number(error.code) : 0, out, err })
    })
    child.stdin!.end(stdin)
  })
  for (const secret of [owner, writer, reader]) expect(result.out + result.err).not.toContain(secret)
  return result
}
const json = async (args: string[], options?: Parameters<typeof mich>[1]) => {
  const { code, out, err } = await mich([...args, '--json'], options)
  expect(code, err).toBe(0)
  return JSON.parse(out)
}
const price = (priceCents: number) => JSON.stringify([{ op: 'update', entity: 'pizza', id: 'la-margherita', data: { priceCents } }])

test('lit : status, tools, call, preview', async () => {
  expect((await mich(['status'])).out).toMatch(/Mich Pizza[\s\S]*Ce soir[\s\S]*Brouillons/)
  expect((await json(['status'])).access.canPublish).toBe(true)
  expect((await json(['tools'])).map((t: { name: string }) => t.name)).toContain('undo_change')
  expect(await json(['call', 'search_catalog', '{"kind":"pizza","query":"margherita"}'])).toBeTruthy()

  const file = join(dir, 'ops.json')
  await writeFile(file, price(1475))
  for (const [source, stdin] of [[price(1475), ''], [`@${file}`, ''], ['-', price(1475)]] as const) {
    const { code, out } = await mich(['preview', source], { stdin })
    expect(code).toBe(0)
    expect(out).toMatch(/La Margherita[\s\S]*→ 14,75/)
  }
})

test('écrit : brouillon, relecture, publication, annulation, rejet', async () => {
  const draft = await json(['call', 'upsert_pizza', '{"idOrSlug":"la-margherita","priceEuros":14.75}'])
  expect(draft.status).toBe('draft')
  expect((await mich(['drafts'])).out).toContain(draft.changesetId)
  expect((await mich(['drafts', 'show', draft.changesetId])).out).toMatch(/→ 14,75/)

  const refused = await mich(['drafts', 'publish', draft.changesetId], { token: writer })
  expect(refused).toMatchObject({ code: 1, err: expect.stringMatching(/publish/) })
  expect((await mich(['drafts', 'publish', draft.changesetId])).code).toBe(0)

  expect((await json(['undo', draft.changesetId, '--publish'])).status).toBe('published')

  const sensitive = await mich(['call', 'apply_operations', '-', '--json'], {
    stdin: JSON.stringify({ title: 'Société', publish: true, operations: [{ op: 'setSetting', key: 'site.contact', value: { company: 'EI CLI' } }] }),
  })
  expect(sensitive.code).toBe(3)
  const { changesetId } = JSON.parse(sensitive.out)
  expect(await mich(['drafts', 'publish', changesetId])).toMatchObject({ code: 1, err: expect.stringMatching(/validation humaine/) })
  expect((await mich(['drafts', 'discard', changesetId])).code).toBe(0)
  expect((await json(['drafts', 'list'])).map((d: { changesetId: string }) => d.changesetId)).not.toContain(changesetId)
})

test('importe une photo, puis l’associe à une pizza par les opérations', async ({ request }) => {
  const photo = join(dir, 'pizza.png')
  await writeFile(photo, PNG)
  const media = await json(['media', 'add', photo, '--alt', 'Une pizza', '--tags', 'pizza,test'], { token: writer })
  expect(media).toMatchObject({ alt: 'Une pizza', contentType: 'image/png', tags: ['pizza', 'test'] })
  expect(await (await request.get(media.url)).body()).toEqual(PNG)

  const linked = await json(['call', 'apply_operations', JSON.stringify({ title: 'Photo', publish: true, operations: [{ op: 'update', entity: 'pizza', id: 'la-margherita', data: { imageUrl: media.url } }] })])
  expect(linked.status).toBe('published')
  expect((await json(['undo', linked.changesetId, '--publish'])).status).toBe('published')

  const fake = join(dir, 'faux.png')
  await writeFile(fake, 'pas une image')
  expect(await mich(['media', 'add', fake])).toMatchObject({ code: 1, err: expect.stringMatching(/Formats acceptés/) })
  const heavy = join(dir, 'lourd.png')
  await writeFile(heavy, Buffer.concat([PNG, Buffer.alloc(8 * 1024 * 1024)]))
  expect(await mich(['media', 'add', heavy])).toMatchObject({ code: 1, err: expect.stringMatching(/trop lourde/) })
  expect(await mich(['media', 'add', photo], { token: reader })).toMatchObject({ code: 1, err: expect.stringMatching(/write/) })
  expect((await request.post('/api/agent/media', { multipart: { file: { name: 'x.png', mimeType: 'image/png', buffer: PNG } } })).status()).toBe(401)
})

test('sauvegarde dans un nouveau fichier, sans écraser', async () => {
  const file = join(dir, 'sauvegarde.json')
  expect((await mich(['backup', file])).code).toBe(0)
  const saved = JSON.parse(await readFile(file, 'utf8'))
  expect(JSON.parse((await mich(['backup'])).out).format).toBe(saved.format)
  expect(await mich(['backup', file])).toMatchObject({ code: 1, err: expect.stringMatching(/existe déjà/) })
})

test('échoue clairement, sans jamais afficher de jeton', async () => {
  const missing = await mich(['status', '--json'], { token: '' })
  expect(missing.code).toBe(2)
  expect(JSON.parse(missing.err).error).toMatch(/MICH_MCP_TOKEN/)
  expect(await mich(['status'], { token: `mich_${'x'.repeat(43)}` })).toMatchObject({ code: 1, err: expect.stringMatching(/Jeton refusé/) })
  expect(await mich(['status'], { env: { MICH_MCP_URL: 'http://127.0.0.1:9/mcp' } })).toMatchObject({ code: 1, err: expect.stringMatching(/injoignable/) })
  expect(await mich(['status'], { env: { MICH_MCP_URL: 'http://exemple.test/mcp' } })).toMatchObject({ code: 2, err: expect.stringMatching(/https/) })
  for (const args of [[], ['inconnue'], ['call', 'x', '{'], ['drafts', 'show'], ['status', '--token', owner], ['status', '--publish'], [owner]]) {
    expect((await mich(args)).code, args[0]).toBe(2)
  }
  expect((await mich(['call', 'outil_inconnu'])).code).toBe(1)
})
