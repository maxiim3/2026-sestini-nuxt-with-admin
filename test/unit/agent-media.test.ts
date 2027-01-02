import { afterEach, describe, expect, it, vi } from 'vitest'
import * as schema from '../../server/database/schema'
import { MEDIA_MAX_BYTES, recordMediaAudit } from '../../server/services/media'
import { readyDb } from '../../server/utils/db-ready'
import { ALL as mediaRoute } from '../../src/pages/api/agent/media'
import { freshDb } from './helpers/mcp'

vi.mock('../../server/utils/db-ready', () => ({
  readyDb: vi.fn(),
}))

const TOKEN = 'unit-test-media-token-0123456789abcdef'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.clearAllMocks()
})

describe('upload média agent (audit extrait + pré-contrôle Content-Length)', () => {
  it('enregistre une entrée d’audit upload_media via le service media', async () => {
    const db = await freshDb()
    await recordMediaAudit(db, { filename: 'pizza.webp', bytes: 128 })
    await recordMediaAudit(db, { filename: null, bytes: 99 }, 'Erreur test')

    const rows = await db.select().from(schema.auditLog)
    expect(rows).toHaveLength(2)
    expect(rows[0]).toMatchObject({ tool: 'upload_media', ok: true, error: null, input: { filename: 'pizza.webp', bytes: 128 } })
    expect(rows[1]).toMatchObject({ tool: 'upload_media', ok: false, error: 'Erreur test', input: { filename: null, bytes: 99 } })
  })

  it('renvoie 413 sans appeler formData() quand Content-Length dépasse la limite', async () => {
    vi.stubEnv('MICH_MCP_TOKEN', TOKEN)
    const db = await freshDb()
    vi.mocked(readyDb).mockResolvedValue(db)

    const declaredBytes = MEDIA_MAX_BYTES + 128 * 1024
    const request = new Request('https://www.mich-pizza.fr/api/agent/media', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${TOKEN}`,
        'Content-Type': 'multipart/form-data; boundary=test',
        'Content-Length': String(declaredBytes),
      },
      body: 'ignored',
    })
    const formDataSpy = vi.spyOn(request, 'formData')

    const response = await mediaRoute({ request } as Parameters<typeof mediaRoute>[0])
    expect(response.status).toBe(413)
    expect(response.headers.get('Cache-Control')).toBe('no-store')
    expect(await response.json()).toEqual({ error: 'Image trop lourde (8 Mo maximum)' })
    expect(formDataSpy).not.toHaveBeenCalled()

    const [audit] = await db.select().from(schema.auditLog)
    expect(audit).toMatchObject({
      tool: 'upload_media',
      ok: false,
      error: 'Image trop lourde (8 Mo maximum)',
      input: { filename: null, bytes: declaredBytes },
    })
  })
})
