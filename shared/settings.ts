import { z } from 'zod'

/** Vide = champ effacé volontairement ; sinon le format doit être bon */
const optional = (format: RegExp, message: string) => z.string().refine(v => !v.trim() || format.test(v.trim()), message)
const required = z.string().refine(v => v.trim() !== '', 'ne peut pas être vide')
const link = optional(/^https?:\/\/\S+$/, 'lien attendu, commençant par https://')

/** Champs connus de chaque réglage du site */
export const SETTING_FIELDS: Record<string, Record<string, z.ZodType>> = {
  'site.brand': { name: required, shortName: z.string(), tagline: z.string() },
  'site.contact': {
    phone: optional(/^\+?[\d\s.()-]{6,}$/, 'numéro de téléphone attendu'),
    email: optional(/^\S+@\S+\.\S+$/, 'adresse e-mail attendue'),
    instagram: link,
    facebook: link,
    company: z.string(),
    siret: z.string().refine(v => !v.trim() || /^\d{14}$/.test(v.replace(/\s/g, '')), '14 chiffres attendus'),
    address: z.string(),
  },
  'site.features': { desserts: z.boolean(), reviews: z.boolean(), featuredOnHome: z.boolean() },
  'site.pitch': { title: required, text: z.string() },
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Applique une modification partielle à un réglage : les champs absents sont
 * conservés. Seuls les champs réellement modifiés sont contrôlés, pour qu'une
 * ancienne valeur déjà en base ne bloque pas le reste du formulaire.
 */
export function mergeSetting(key: string, stored: unknown, patch: unknown): unknown {
  const fields = SETTING_FIELDS[key]
  if (!fields && stored === undefined) {
    throw new Error(`réglage inconnu « ${key} ». Réglages possibles : ${Object.keys(SETTING_FIELDS).join(', ')}`)
  }
  if (!isRecord(patch)) {
    if (fields || isRecord(stored)) throw new Error(`« ${key} » attend un objet avec les seuls champs à modifier`)
    return patch
  }
  const base = isRecord(stored) ? stored : {}
  if (fields) {
    for (const [field, value] of Object.entries(patch)) {
      if (JSON.stringify(value) === JSON.stringify(base[field])) continue
      const schema = fields[field]
      if (!schema) throw new Error(`champ inconnu « ${field} » dans « ${key} ». Champs possibles : ${Object.keys(fields).join(', ')}`)
      const parsed = schema.safeParse(value)
      if (!parsed.success) throw new Error(`« ${key}.${field} » : ${parsed.error.issues[0]!.message}`)
    }
  }
  return { ...base, ...patch }
}

/** Noms affichés dans l'atelier à la place des clés techniques */
export const SETTING_LABELS: Record<string, string> = {
  'site.brand': 'Identité et marque',
  'site.contact': 'Contact et mentions légales',
  'site.features': 'Modules visibles',
  'site.pitch': 'Présentation',
  'name': 'Nom complet',
  'shortName': 'Nom court',
  'tagline': 'Accroche',
  'phone': 'Téléphone',
  'email': 'E-mail',
  'instagram': 'Instagram',
  'facebook': 'Facebook',
  'company': 'Raison sociale',
  'siret': 'Numéro SIRET',
  'address': 'Adresse du siège',
  'desserts': 'Desserts',
  'reviews': 'Avis clients',
  'featuredOnHome': 'Pizza du moment sur l\'accueil',
  'title': 'Titre',
  'text': 'Texte',
}
