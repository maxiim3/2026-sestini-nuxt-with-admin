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
export function formatLegalPublisher(input: LegalPublisherInput): LegalPublisher {
  const brandName = clean(input.brandName)
  const { company, siret, address } = normalizeLegalContact(input)
  const siretSuffix = siret ? ` (SIRET : ${siret})` : ''

  let summary: string
  if (brandName && company && company.toLowerCase() !== brandName.toLowerCase()) {
    summary = `${brandName}, nom commercial (camion pizza au feu de bois), édité par ${company}${siretSuffix}.`
  }
  else if (brandName) {
    summary = `${brandName}, camion pizza au feu de bois${siretSuffix}.`
  }
  else if (company) {
    summary = `${company}${siretSuffix}, camion pizza au feu de bois.`
  }
  else {
    summary = `Camion pizza au feu de bois${siretSuffix}.`
  }

  return {
    summary,
    address: address || null,
  }
}
