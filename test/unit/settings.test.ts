import { eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SITE_SETTINGS } from '../../server/database/seed'
import * as schema from '../../server/database/schema'
import { applyImport, exportBackup, planImport } from '../../server/services/backup'
import { backupToSheets, sheetsToBackup } from '../../server/services/backup-sheets'
import { loadPublicSnapshot, loadSettings } from '../../server/services/catalog'
import { type Actor, applyOperations, commitOperations, proposeChangeset } from '../../server/services/operations'
import { validateBackup } from '../../shared/backup'
import { DEFAULT_SETTINGS, nextSetting, parseSettings, settingProblems, toE164 } from '../../shared/domain/settings'
import { freshDb, mcpClient, type TestDb } from './helpers/mcp'

const human: Actor = { type: 'user', id: null, label: 'test', role: 'owner' }

describe('téléphone E.164', () => {
  it.each([
    ['07 88 52 91 78', '+33788529178'],
    ['0788529178', '+33788529178'],
    ['07.88.52.91.78', '+33788529178'],
    ['+33 7 88 52 91 78', '+33788529178'],
    ['+33 (0)7 88 52 91 78', '+33788529178'],
    ['0033 7 88 52 91 78', '+33788529178'],
    ['33788529178', '+33788529178'],
    ['+34 612 34 56 78', '+34612345678'],
  ])('%s → %s', (raw, expected) => expect(toE164(raw)).toBe(expected))

  it.each(['', '12', '788529178', '07 88 52 91', '07 88 52 91 78 le soir', '+0788529178'])('refuse « %s »', raw => expect(toE164(raw)).toBeNull())
})

describe('lecture tolérante', () => {
  it('sans rien en base, rend les valeurs par défaut', () => {
    expect(parseSettings({})).toEqual(DEFAULT_SETTINGS)
    expect(parseSettings(undefined)).toEqual(DEFAULT_SETTINGS)
    expect(DEFAULT_SETTINGS['site.brand']).toEqual({ name: 'Mich Pizza', shortName: 'Mich', tagline: 'La pizza au feu de bois' })
    expect(DEFAULT_SETTINGS.phoneE164).toBe('+33788529178')
    expect(DEFAULT_SETTINGS['site.contact']).toMatchObject({ company: '', siret: '', address: '' })
  })

  it('complète un réglage partiel', () => {
    const settings = parseSettings({ 'site.brand': { name: 'Autre Enseigne', shortName: '' }, 'site.contact': { phone: '06 11 22 33 44' }, 'site.features': { reviews: false } })
    expect(settings['site.brand']).toEqual({ name: 'Autre Enseigne', shortName: 'Mich', tagline: 'La pizza au feu de bois' })
    expect(settings.phoneE164).toBe('+33611223344')
    expect(settings['site.features']).toEqual({ desserts: false, reviews: false, featuredOnHome: true })
  })

  it('remplace une valeur corrompue par le défaut et la signale', () => {
    const report = vi.fn()
    const settings = parseSettings({
      'site.brand': 'texte',
      'site.contact': { phone: 'à venir', email: 12, instagram: 'instagram.com/x', facebook: null, company: { a: 1 } },
      'site.features': { desserts: 'oui' },
      'site.pitch': [],
    }, report)
    expect(settings).toEqual(DEFAULT_SETTINGS)
    expect(report.mock.calls.map(([field]) => field)).toEqual(['site.brand', 'site.contact.phone', 'site.contact.email', 'site.contact.instagram', 'site.contact.company', 'site.features.desserts', 'site.pitch'])
  })

  it('n’efface jamais une mention légale mal formée', () => {
    const report = vi.fn()
    expect(parseSettings({ 'site.contact': { siret: 'en cours' } }, report)['site.contact'].siret).toBe('en cours')
    expect(parseSettings({ 'site.contact': { siret: 13334819300011 } }, report)['site.contact'].siret).toBe('13334819300011')
    expect(report).toHaveBeenCalledTimes(2)
  })

  it('garde un e-mail effacé, mais jamais un téléphone vide', () => {
    const settings = parseSettings({ 'site.contact': { email: '', phone: ' ' } })
    expect(settings['site.contact'].email).toBe('')
    expect(settings.phoneE164).toBe(DEFAULT_SETTINGS.phoneE164)
  })

  it('relit sans rien changer ce qu’elle a rendu', () => {
    const settings = parseSettings(SITE_SETTINGS)
    expect(parseSettings(settings)).toEqual(settings)
  })
})

describe('écriture stricte', () => {
  it('les réglages d’origine sont valides', () => {
    for (const [key, value] of Object.entries(SITE_SETTINGS)) expect(nextSetting(key, undefined, value, 'replace')).toEqual(value)
  })

  it('nomme chaque champ en défaut', () => {
    expect(settingProblems('site.contact', {}, { phone: '12', email: 'x', constructor: 'x' })).toEqual([
      { field: 'phone', message: 'numéro de téléphone attendu' },
      { field: 'email', message: 'adresse e-mail attendue' },
      { field: 'constructor', message: expect.stringContaining('champ inconnu') },
    ])
  })
})

describe('chaque chemin d’écriture valide', () => {
  let db: TestDb
  beforeEach(async () => {
    db = await freshDb()
  })
  const stored = async (key: string) => (await db.select().from(schema.settings).where(eq(schema.settings.key, key)))[0]?.value as Record<string, unknown>
  const force = (key: string, value: unknown) => db.insert(schema.settings).values({ key, value }).onConflictDoUpdate({ target: schema.settings.key, set: { value } })

  const invalid: [string, string, unknown][] = [
    ['téléphone', 'site.contact', { phone: '12' }],
    ['SIRET', 'site.contact', { siret: 13334819300011 }],
    ['champ inconnu', 'site.contact', { fax: '04' }],
    ['nom vide', 'site.brand', { name: '' }],
    ['drapeau', 'site.features', { desserts: 'oui' }],
    ['réglage inconnu', 'site.landing', { variant: 'four' }],
    ['texte seul', 'site.pitch', 'texte'],
  ]
  for (const mode of ['merge', 'replace'] as const) {
    it.each(invalid)(`${mode} : refuse %s`, async (_, key, value) => {
      const before = await stored(key)
      const ops = [{ op: 'setSetting', key, value, mode }]
      await expect(commitOperations(db, 'Test', ops, human)).rejects.toThrow()
      await expect(proposeChangeset(db, 'Test', ops, human)).rejects.toThrow()
      const res = await (await mcpClient(db))('apply-operations', { title: 'Test', operations: ops })
      expect(res.ok).toBe(false)
      expect(await stored(key)).toEqual(before)
    })
  }

  it('refuse un réglage inconnu même s’il traîne en base', async () => {
    await force('site.landing', { variant: 'four' })
    await expect(commitOperations(db, 'Test', [{ op: 'setSetting', key: 'site.landing', value: { variant: 'one' } }], human)).rejects.toThrow(/réglage inconnu/)
  })

  it('restaurer une révision invalide est refusé, sans rien écrire', async () => {
    const valid = await stored('site.contact')
    await force('site.contact', { ...valid, phone: 'à venir' })
    await applyOperations(db, [{ op: 'setSetting', key: 'site.contact', value: { phone: '06 11 22 33 44' } }], human)
    const [revision] = await db.select().from(schema.revisions).where(eq(schema.revisions.entityId, 'site.contact'))
    await expect(applyOperations(db, [{ op: 'restoreRevision', revisionId: revision!.id }], human)).rejects.toThrow(/phone/)
    expect((await stored('site.contact')).phone).toBe('06 11 22 33 44')
  })

  it('un import signale la valeur invalide dès l’aperçu, et n’écrit rien', async () => {
    const current = await exportBackup(db)
    const incoming = structuredClone(current)
    incoming.settings['site.contact'] = { ...await stored('site.contact'), phone: '12' }
    incoming.settings['site.pitch'] = { title: 'Neuf', text: '' }
    const plan = planImport(current, incoming)
    expect(plan.errors).toEqual(['Réglages › Contact et mentions légales › Téléphone : numéro de téléphone attendu'])
    await expect(applyImport(db, plan, 'Import', human)).rejects.toThrow(/phone/)
    expect(await stored('site.pitch')).toEqual(SITE_SETTINGS['site.pitch'])
  })

  it('un ancien fichier reste importable : réglage disparu ignoré, champ nul vidé', async () => {
    const current = await exportBackup(db)
    const incoming = structuredClone(current)
    incoming.settings['site.landing'] = { variant: 'four' }
    incoming.settings['site.contact'] = { ...await stored('site.contact'), facebook: null }
    const plan = planImport(current, incoming)
    expect(plan.errors).toEqual([])
    expect(plan.warnings.join()).toContain('site.landing')
    await applyImport(db, plan, 'Import', human)
    expect((await stored('site.contact')).facebook).toBe('')
    expect(await stored('site.landing')).toBeUndefined()
  })

  it('un champ vide survit à un aller-retour par Excel', async () => {
    await force('site.contact', { ...await stored('site.contact'), facebook: '' })
    const current = await exportBackup(db)
    // Excel ne distingue pas une cellule vide d'un texte vide
    const sheets = backupToSheets(current).map(s => ({ ...s, rows: [s.columns.map(c => c.header), ...s.rows.map(r => r.map(c => c === '' ? null : c))] }))
    const result = validateBackup(sheetsToBackup(sheets).raw)
    if (!result.ok) throw new Error(result.errors.join())
    expect(planImport(current, result.backup).operations).toEqual([])
  })

  it('Excel : « oui » et « non » règlent un module', async () => {
    const current = await exportBackup(db)
    const typed = new Map([['desserts', 'Oui'], ['reviews', ' non ']])
    const sheets = backupToSheets(current).map(s => ({
      ...s,
      rows: [s.columns.map(c => c.header), ...s.rows.map(r => r[0] === 'site.features' && typed.has(String(r[1])) ? [r[0], r[1], typed.get(String(r[1]))] : r)],
    }))
    const result = validateBackup(sheetsToBackup(sheets).raw)
    if (!result.ok) throw new Error(result.errors.join())
    const plan = planImport(current, result.backup)
    expect(plan.errors).toEqual([])
    await applyImport(db, plan, 'Import', human)
    expect(await stored('site.features')).toMatchObject({ desserts: true, reviews: false })
  })

  it('un import prévient de chaque coordonnée enregistrée absente du fichier', async () => {
    await force('site.contact', { phone: '06 11 22 33 44', email: '', company: 'Société test', siret: '12345678901234', address: '1 rue du Test' })
    const current = await exportBackup(db)
    const incoming = structuredClone(current)
    incoming.settings['site.contact'] = { phone: '06 11 22 33 44' }
    expect(planImport(current, incoming).warnings).toEqual(['Raison sociale', 'Numéro SIRET', 'Adresse du siège'].map(label =>
      `Réglages › Contact et mentions légales › ${label} : absent du fichier, la valeur actuelle sera effacée.`))
  })

  it('une base abîmée ne casse pas le site public', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    await force('site.contact', { ...await stored('site.contact'), phone: ['x'], siret: 'en cours' })
    await force('site.brand', 'texte')
    await db.run(`update settings set value = '{abc' where key = 'site.features'`)
    const { settings } = await loadPublicSnapshot(db)
    expect(settings['site.brand']).toEqual(DEFAULT_SETTINGS['site.brand'])
    expect(settings.phoneE164).toBe(DEFAULT_SETTINGS.phoneE164)
    expect(settings['site.contact'].siret).toBe('en cours')
    expect(settings['site.features']).toEqual(DEFAULT_SETTINGS['site.features'])
    const count = warn.mock.calls.length
    expect(count).toBe(4)
    await loadSettings(db)
    expect(warn).toHaveBeenCalledTimes(count)
    warn.mockRestore()
  })

  it('un agent peut renvoyer tel quel ce que get_settings lui donne', async () => {
    const call = await mcpClient(db)
    const { data } = await call('get-settings')
    const res = await call('apply-operations', { title: 'Renvoi', operations: [{ op: 'setSetting', key: 'site.contact', value: data['site.contact'] }] })
    expect(res.ok, res.text).toBe(true)
  })
})
