import { describe, expect, it } from 'vitest'
import { formatLegalPublisher, normalizeLegalContact } from '../../shared/domain/legal'

describe('mentions légales — normalisation contact', () => {
  it('renvoie des chaînes vides sans aucun fallback Sestini quand les champs sont absents ou blancs', () => {
    expect(normalizeLegalContact(undefined)).toEqual({ company: '', siret: '', address: '' })
    expect(normalizeLegalContact({ company: '   ', siret: null, address: '' })).toEqual({
      company: '',
      siret: '',
      address: '',
    })
  })

  it('nettoie les espaces superflus autour des valeurs renseignées', () => {
    expect(normalizeLegalContact({
      company: '  Entrepreneur individuel — Michel Dupont  ',
      siret: ' 123 456 789 00012 ',
      address: ' 10 rue des Oliviers, 34000 Montpellier ',
    })).toEqual({
      company: 'Entrepreneur individuel — Michel Dupont',
      siret: '123 456 789 00012',
      address: '10 rue des Oliviers, 34000 Montpellier',
    })
  })
})

describe('mentions légales — éditeur légal', () => {
  it('affiche le nom commercial actif et l\'EI exploitant avec SIRET et siège social', () => {
    const result = formatLegalPublisher({
      brandName: 'Mich Pizza',
      company: 'Entrepreneur individuel — Michel Dupont',
      siret: '123 456 789 00012',
      address: '10 rue des Oliviers, 34000 Montpellier',
    })

    expect(result.summary).toBe(
      'Mich Pizza, nom commercial (camion pizza au feu de bois), édité par Entrepreneur individuel — Michel Dupont (SIRET : 123 456 789 00012).',
    )
    expect(result.address).toBe('10 rue des Oliviers, 34000 Montpellier')
    expect(result.summary).not.toContain('Sestini')
  })

  it('rend proprement l\'éditeur quand company, siret et address sont vides', () => {
    const result = formatLegalPublisher({
      brandName: 'Mich Pizza',
      company: '',
      siret: '',
      address: '',
    })

    expect(result.summary).toBe('Mich Pizza, camion pizza au feu de bois.')
    expect(result.address).toBeNull()
    expect(result.summary).not.toContain('Sestini')
  })

  it('affiche l\'EI sans parenthèse SIRET quand le SIRET est vide', () => {
    const result = formatLegalPublisher({
      brandName: 'Mich Pizza',
      company: 'Entrepreneur individuel — Michel Dupont',
      siret: '',
    })

    expect(result.summary).toBe(
      'Mich Pizza, nom commercial (camion pizza au feu de bois), édité par Entrepreneur individuel — Michel Dupont.',
    )
    expect(result.address).toBeNull()
  })

  it('évite la répétition quand la raison sociale est identique au nom commercial', () => {
    const result = formatLegalPublisher({
      brandName: 'Mich Pizza',
      company: 'mich pizza',
      siret: '123 456 789 00012',
    })

    expect(result.summary).toBe('Mich Pizza, camion pizza au feu de bois (SIRET : 123 456 789 00012).')
  })

  it('reste propre si la marque active est absente', () => {
    expect(formatLegalPublisher({ company: 'EI — Exploitant', siret: '123 456 789 00012' }).summary)
      .toBe('EI — Exploitant (SIRET : 123 456 789 00012), camion pizza au feu de bois.')
    expect(formatLegalPublisher({}).summary).toBe('Camion pizza au feu de bois.')
  })
})
