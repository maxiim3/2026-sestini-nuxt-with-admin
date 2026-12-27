import { describe, expect, it } from 'vitest'
import * as s from '../../server/database/schema'
import { loadPrintData } from '../../server/services/print'
import { modelParams, pageSize, parsePrintOptions, printPath } from '../../shared/domain/print'
import { freshDb } from './helpers/mcp'

describe('atelier d’impression', () => {
  it('applique les valeurs par défaut du modèle', () => {
    expect(parsePrintOptions('pizza-du-moment', {})).toEqual({ format: 'A5', orientation: 'portrait', theme: 'clair', lang: 'fr' })
    expect(parsePrintOptions('carte', { format: 'a3', theme: 'sombre', lang: 'it', orientation: 'landscape' }))
      .toEqual({ format: 'A3', orientation: 'landscape', theme: 'sombre', lang: 'it' })
  })

  it('ignore les valeurs inconnues', () => {
    expect(parsePrintOptions('carte', { format: 'A0', theme: 'rose', lang: 'de' })).toMatchObject({ format: 'A4', theme: 'clair', lang: 'fr' })
  })

  it('inverse les dimensions en paysage', () => {
    expect(pageSize('A4', 'landscape')).toEqual({ width: 297, height: 210 })
  })

  it('construit le chemin sans paramètres vides et ne garde que ceux du modèle', () => {
    expect(printPath('fermeture', { format: 'A4', from: '2026-11-02', to: '', title: undefined })).toBe('/print/fermeture?format=A4&from=2026-11-02')
    expect(modelParams('semaine', { from: '2026-10-21', exception: 'x', format: 'A3' })).toEqual({ from: '2026-10-21' })
  })
})

describe('message automatique d’une affiche', () => {
  // Du 10 août 00:00 au 12 août 00:00 (exclu) à Paris : les 10 et 11 août
  it.each([
    ['UTC', '2026-08-09T22:00:00.000Z', '2026-08-11T22:00:00.000Z'],
    ['avec décalage', '2026-08-10T00:00:00+02:00', '2026-08-12T00:00:00+02:00'],
  ])('ne retient que les jours couverts à Paris (%s)', async (_, startsAt, endsAt) => {
    const db = await freshDb()
    await db.delete(s.modalMessages)
    await db.insert(s.modalMessages).values({ id: 'conges', kind: 'closure', title: 'Congés', body: 'Pause', startsAt, endsAt })
    const messageFor = async (from: string, to = from) => {
      const data = await loadPrintData(db, 'fermeture', { from, to })
      return 'message' in data ? data.message?.id ?? null : null
    }
    expect(await messageFor('2026-08-09')).toBeNull()
    expect(await messageFor('2026-08-10')).toBe('conges')
    expect(await messageFor('2026-08-11')).toBe('conges')
    expect(await messageFor('2026-08-12')).toBeNull()
    expect(await messageFor('2026-08-01', '2026-08-31')).toBe('conges')
  })
})
