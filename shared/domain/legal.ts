import { DEFAULT_LOCALE, type Locale } from './constants'

const LEGAL_TEXT: Record<Locale, { truck: string, tradeName: string, publishedBy: string, siret: string }> = {
  fr: { truck: 'camion pizza au feu de bois', tradeName: 'nom commercial', publishedBy: 'édité par', siret: 'SIRET :' },
  en: { truck: 'wood-fired pizza truck', tradeName: 'trading name', publishedBy: 'published by', siret: 'SIRET:' },
  es: { truck: 'camión de pizzas al horno de leña', tradeName: 'nombre comercial', publishedBy: 'editado por', siret: 'SIRET:' },
  it: { truck: 'furgone delle pizze al forno a legna', tradeName: 'nome commerciale', publishedBy: 'edito da', siret: 'SIRET:' },
}

export interface LegalContactInput {
  company?: string | null
  siret?: string | null
  address?: string | null
}

export interface LegalContact {
  company: string
  siret: string
  address: string
}

export interface LegalPublisherInput extends LegalContactInput {
  brandName?: string | null
}

export interface LegalPublisher {
  summary: string
  address: string | null
}

function clean(value?: string | null): string {
  return value?.trim() ?? ''
}

/** Normalise les champs légaux de `site.contact` sans aucun fallback en dur. */
export function normalizeLegalContact(contact?: LegalContactInput | null): LegalContact {
  return {
    company: clean(contact?.company),
    siret: clean(contact?.siret),
    address: clean(contact?.address),
  }
}

/**
 * Formate la mention d'éditeur légal pour la page Mentions légales.
 * Combine le nom commercial actif (`site.brand.name`) et l'entité exploitante (`site.contact`),
 * avec un rendu propre même lorsque les champs optionnels sont vides.
 */
export function formatLegalPublisher(input: LegalPublisherInput, locale: Locale = DEFAULT_LOCALE): LegalPublisher {
  const text = LEGAL_TEXT[locale]
  const brandName = clean(input.brandName)
  const { company, siret, address } = normalizeLegalContact(input)
  const siretSuffix = siret ? ` (${text.siret} ${siret})` : ''

  let summary: string
  if (brandName && company && company.toLowerCase() !== brandName.toLowerCase()) {
    summary = `${brandName}, ${text.tradeName} (${text.truck}), ${text.publishedBy} ${company}${siretSuffix}.`
  }
  else if (brandName) {
    summary = `${brandName}, ${text.truck}${siretSuffix}.`
  }
  else if (company) {
    summary = `${company}${siretSuffix}, ${text.truck}.`
  }
  else {
    summary = `${text.truck.charAt(0).toUpperCase()}${text.truck.slice(1)}${siretSuffix}.`
  }

  return {
    summary,
    address: address || null,
  }
}
