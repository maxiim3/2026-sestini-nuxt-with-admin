import { describe, expect, it } from 'vitest'
import en from '../../i18n/locales/en.json'
import es from '../../i18n/locales/es.json'
import fr from '../../i18n/locales/fr.json'
import it_ from '../../i18n/locales/it.json'
import { formatLegalPublisher } from '../../shared/domain/legal'
import { closureTitle, openingDayLabel } from '../../shared/domain/schedule'

/** « chemin.de.la.clé {paramètres} » de chaque texte */
function shape(node: object, path = ''): string[] {
  return Object.entries(node).flatMap(([key, value]) => typeof value === 'object'
    ? shape(value, `${path}${key}.`)
    : [`${path}${key} ${[...new Set(String(value).match(/\{\w+\}/g))].sort().join('')}`])
}

describe('traductions', () => {
  it.each([['en', en], ['es', es], ['it', it_]])('%s : mêmes clés et mêmes paramètres que le français', (_, messages) => {
    // Le titre français de « Nous trouver » ne cite pas la marque
    const comparable = (m: object) => shape(m).map(s => s.replace(/^(findUs\.seoTitle) .*/, '$1')).sort()
    expect(comparable(messages)).toEqual(comparable(fr))
  })

  it('titre une fermeture dans chaque langue', () => {
    const titles = (endsOn: string) => (['fr', 'en', 'es', 'it'] as const).map(l => closureTitle(endsOn, '2026-12-27', l))
    expect(titles('2026-12-27')).toEqual(['Fermé aujourd’hui', 'Closed today', 'Cerrado hoy', 'Chiuso oggi'])
    expect(titles('2027-01-04')).toEqual(['Fermé jusqu’au 4 janvier', 'Closed until 4 January', 'Cerrado hasta el 4 de enero', 'Chiuso fino al 4 gennaio'])
    expect(titles('2027-01-01').at(-1)).toBe('Chiuso fino al 1º gennaio')
    expect(titles('2027-01-08').at(-1)).toBe('Chiuso fino all’8 gennaio')
  })

  it('nomme le jour d’ouverture dans chaque langue', () => {
    const labels = (date: string, fullDate = false) => (['fr', 'en', 'es', 'it'] as const).map(locale => openingDayLabel(date, '2026-12-27', { fullDate, locale }))
    expect(labels('2026-12-27')).toEqual(['Ce soir', 'Tonight', 'Esta noche', 'Stasera'])
    expect(labels('2026-12-28')).toEqual(['Demain soir', 'Tomorrow evening', 'Mañana por la noche', 'Domani sera'])
    expect(labels('2026-12-29')).toEqual(['Mardi soir', 'Tuesday evening', 'Martes por la noche', 'Martedì sera'])
    expect(labels('2026-12-29', true)).toEqual(['Mardi 29 décembre', 'Tuesday 29 December', 'Martes 29 de diciembre', 'Martedì 29 dicembre'])
  })

  it('traduit la mention d’éditeur sans toucher aux données de l’entreprise', () => {
    expect(formatLegalPublisher({ brandName: 'Mich Pizza', company: 'EI — Michel Dupont', siret: '123' }, 'en').summary)
      .toBe('Mich Pizza, trading name (wood-fired pizza truck), published by EI — Michel Dupont (SIRET: 123).')
  })
})
