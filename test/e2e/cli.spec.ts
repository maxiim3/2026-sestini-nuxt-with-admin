import { execFile } from 'node:child_process'
import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'

test.describe.configure({ mode: 'serial' })

const TOKEN = process.env.MICH_MCP_TOKEN || 'e2e-owner-bearer-token-0123456789abcdef0123456789'
// PNG 1 × 1 valide
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')
const EXPECTED_TOOLS = [
  'site_overview',
  'get_menu',
  'search_catalog',
  'get_schedule',
  'list_modal_messages',
  'get_history',
  'get_settings',
  'list_media',
  'export_backup',
  'get_analytics',
  'get_print_document',
  'set_pizza_du_moment',
  'upsert_pizza',
  'add_schedule_exception',
  'schedule_modal_message',
  'apply_operations',
  'preview_operations',
  'undo_change',
  'decide_draft',
]

let dir = ''
let url = ''

test.beforeAll(async ({ baseURL }) => {
  dir = await mkdtemp(join(tmpdir(), 'mich-cli-'))
  url = `${baseURL}/mcp`
})

/** Lance la vraie commande dans un processus séparé ; vérifie qu'aucun secret ne fuite */
async function mich(args: string[], { token = TOKEN, stdin = '', env = {} }: { token?: string, stdin?: string, env?: Record<string, string> } = {}) {
  const result = await new Promise<{ code: number, out: string, err: string }>((resolve) => {
    const child = execFile(process.execPath, ['scripts/mich.mjs', ...args], {
      env: { PATH: process.env.PATH, MICH_MCP_URL: url, MICH_MCP_TOKEN: token, ...env } as NodeJS.ProcessEnv,
    }, (error, out, err) => {
      resolve({ code: error ? Number(error.code) : 0, out, err })
    })
    child.stdin!.end(stdin)
  })
  expect(result.out + result.err).not.toContain(TOKEN)
  return result
}

const json = async (args: string[], options?: Parameters<typeof mich>[1]) => {
  const { code, out, err } = await mich([...args, '--json'], options)
  expect(code, err).toBe(0)
  return JSON.parse(out)
}

const price = (priceCents: number) => JSON.stringify([{ op: 'update', entity: 'pizza', id: 'la-margherita', data: { priceCents } }])

test('routes admin/atelier retirées (404 + no-store) et auth Bearer sur toutes les méthodes', async ({ request }) => {
  for (const path of ['/atelier', '/atelier/brouillons', '/api/admin/overview', '/api/admin/tokens', '/api/auth/magic-link']) {
    const res = await request.get(path)
    expect(res.status(), path).toBe(404)
    expect(res.headers()['cache-control'], path).toBe('no-store')
  }

  for (const method of ['get', 'post', 'delete'] as const) {
    const res = await request[method]('/mcp')
    expect(res.status(), `${method.toUpperCase()} /mcp`).toBe(401)
    expect(res.headers()['www-authenticate']).toBe('Bearer realm="mich-pizza-mcp"')
    expect(res.headers()['cache-control']).toBe('no-store')
    expect(await res.text()).not.toContain(TOKEN)
  }

  for (const method of ['get', 'post'] as const) {
    const res = await request[method]('/api/agent/media')
    expect(res.status(), `${method.toUpperCase()} /api/agent/media`).toBe(401)
    expect(res.headers()['www-authenticate']).toBe('Bearer realm="mich-pizza-mcp"')
    expect(res.headers()['cache-control']).toBe('no-store')
    expect(await res.text()).not.toContain(TOKEN)
  }
})

test('lit : status, tools (19 outils), call, preview (arg, @file, stdin)', async () => {
  expect((await mich(['status'])).out).toMatch(/Mich Pizza[\s\S]*Ce soir[\s\S]*Brouillons/)
  const status = await json(['status'])
  expect(status.access).toMatchObject({ label: 'owner', role: 'owner', canPublish: true })
  expect(status.urls.drafts).toBeUndefined()

  const tools = (await json(['tools'])).map((t: { name: string }) => t.name)
  expect(tools).toHaveLength(19)
  for (const expected of EXPECTED_TOOLS) expect(tools).toContain(expected)

  expect(await json(['call', 'search_catalog', '{"kind":"pizza","query":"margherita"}'])).toBeTruthy()

  const file = join(dir, 'ops.json')
  await writeFile(file, price(1475))
  for (const [source, stdin] of [[price(1475), ''], [`@${file}`, ''], ['-', price(1475)]] as const) {
    const { code, out } = await mich(['preview', source], { stdin })
    expect(code).toBe(0)
    expect(out).toMatch(/La Margherita[\s\S]*→ 14,75/)
  }
})

test('écrit : brouillon courant → publish → undo --publish ; sensible (exit 3) → refus sans --confirm → --confirm → discard', async () => {
  const draft = await json(['call', 'upsert_pizza', '{"idOrSlug":"la-margherita","priceEuros":14.75}'])
  expect(draft.status).toBe('draft')
  expect((await mich(['drafts'])).out).toContain(draft.changesetId)
  expect((await mich(['drafts', 'show', draft.changesetId])).out).toMatch(/→ 14,75/)

  expect((await mich(['drafts', 'publish', draft.changesetId])).code).toBe(0)
  expect((await json(['undo', draft.changesetId, '--publish'])).status).toBe('published')

  // Changement sensible 1 : refus sans --confirm, publication avec --confirm, puis annulation
  const sensitive1 = await mich(['call', 'apply_operations', '-', '--json'], {
    stdin: JSON.stringify({ title: 'Société CLI', publish: true, operations: [{ op: 'setSetting', key: 'site.contact', value: { company: 'EI CLI Confirmée' } }] }),
  })
  expect(sensitive1.code).toBe(3)
  const { changesetId: id1, needsConfirmation } = JSON.parse(sensitive1.out)
  expect(needsConfirmation.join(' ')).toMatch(/mentions légales|contact/)
  expect((await mich(['drafts', 'show', id1])).out).toMatch(/Confirmation explicite requise/)
  expect(await mich(['drafts', 'publish', id1])).toMatchObject({ code: 1, err: expect.stringMatching(/confirmSensitive|--confirm/) })
  expect((await mich(['drafts', 'publish', id1, '--confirm'])).code).toBe(0)
  expect((await json(['call', 'get_settings']))['site.contact'].company).toBe('EI CLI Confirmée')

  // Annuler une modification de réglage sensible reste en brouillon jusqu'à --confirm
  const undoSensitive = await mich(['undo', id1, '--publish', '--json'])
  expect(undoSensitive.code).toBe(3)
  const undoId = JSON.parse(undoSensitive.out).changesetId
  expect((await mich(['drafts', 'publish', undoId, '--confirm'])).code).toBe(0)

  // Changement sensible 2 : rejet via discard
  const sensitive2 = await mich(['call', 'apply_operations', '-', '--json'], {
    stdin: JSON.stringify({ title: 'Société rejetée', publish: true, operations: [{ op: 'setSetting', key: 'site.contact', value: { company: 'EI Rejetée' } }] }),
  })
  expect(sensitive2.code).toBe(3)
  const { changesetId: id2 } = JSON.parse(sensitive2.out)
  expect((await mich(['drafts', 'discard', id2])).code).toBe(0)
  expect((await json(['drafts', 'list'])).map((d: { changesetId: string }) => d.changesetId)).not.toContain(id2)
})

test('importe une photo, puis l’associe à une pizza par les opérations', async ({ request }) => {
  const photo = join(dir, 'pizza.png')
  await writeFile(photo, PNG)
  const media = await json(['media', 'add', photo, '--alt', 'Une pizza', '--tags', 'pizza,test'])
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
  expect(await mich(['media', 'add', photo], { token: `mich_${'x'.repeat(43)}` })).toMatchObject({ code: 1, err: expect.stringMatching(/Jeton refusé/) })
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
  for (const args of [[], ['inconnue'], ['call', 'x', '{'], ['drafts', 'show'], ['status', '--token', TOKEN], ['status', '--publish'], ['status', '--confirm'], [TOKEN]]) {
    expect((await mich(args)).code, args[0]).toBe(2)
  }
  expect((await mich(['call', 'outil_inconnu'])).code).toBe(1)
})
