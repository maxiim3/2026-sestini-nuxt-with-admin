import { DEFAULT_BRAND } from './brand'

/**
 * Réglages du site : une seule table de champs dont découlent les types, les
 * valeurs par défaut, la lecture (tolérante) et l'écriture (stricte).
 * Sans Zod : ce module est chargé par le site public.
 */

interface Field<T> {
  fallback: T
  /** Ce qui ne va pas dans une valeur, ou null */
  check: (value: unknown) => string | null
  /** Valeur affichable, même si celle en base est invalide */
  read: (value: unknown) => T
}

interface TextOptions {
  required?: boolean
  /** Contrôle du format d'un texte non vide */
  format?: (value: string) => string | null
  /** Texte vide : le garder vide plutôt que d'afficher la valeur par défaut */
  keepBlank?: boolean
  /** Format invalide : afficher quand même le texte en base */
  keepInvalid?: boolean
}

function text(fallback: string, { required, format, keepBlank, keepInvalid }: TextOptions = {}): Field<string> {
  return {
    fallback,
    check: (value) => {
      if (typeof value !== 'string') return 'texte attendu'
      if (!value.trim()) return required ? 'ne peut pas être vide' : null
      return format?.(value.trim()) ?? null
    },
    read: (value) => {
      const raw = typeof value === 'number' ? String(value) : value
      if (typeof raw !== 'string') return fallback
      const clean = raw.trim()
      if (!clean) return keepBlank ? '' : fallback
      return keepInvalid || !format?.(clean) ? clean : fallback
    },
  }
}

function flag(fallback: boolean): Field<boolean> {
  return {
    fallback,
    check: value => typeof value === 'boolean' ? null : 'oui ou non attendu (true ou false)',
    read: value => typeof value === 'boolean' ? value : fallback,
  }
}

const matches = (pattern: RegExp, message: string) => (value: string) => pattern.test(value) ? null : message
const link = () => text('', { format: matches(/^https?:\/\/\S+$/, 'lien attendu, commençant par https://') })

/** Numéro au format international E.164 ; sans indicatif, il est français. Null s'il n'est pas composable. */
export function toE164(raw: string): string | null {
  if (!/^\s*\+?[\d\s.()/-]+$/.test(raw)) return null
  const digits = raw.replace(/\(0\)/, '').replace(/[^\d+]/g, '').replace(/^00/, '+')
  const international = digits.replace(/^0(?=\d{9}$)/, '+33').replace(/^33(?=\d{9}$)/, '+33').replace(/^\+330/, '+33')
  const valid = international.startsWith('+33') ? /^\+33[1-9]\d{8}$/ : /^\+[1-9]\d{7,14}$/
  return valid.test(international) ? international : null
}

const FIELDS = {
  'site.brand': {
    name: text(DEFAULT_BRAND.name, { required: true }),
    shortName: text(DEFAULT_BRAND.shortName),
    tagline: text(DEFAULT_BRAND.tagline),
  },
  'site.contact': {
    phone: text('07 88 52 91 78', { format: value => toE164(value) ? null : 'numéro de téléphone attendu' }),
    email: text(DEFAULT_BRAND.mailFromAddress, { format: matches(/^\S+@\S+\.\S+$/, 'adresse e-mail attendue'), keepBlank: true }),
    instagram: link(),
    facebook: link(),
    // Mentions légales : aucun défaut nominatif, et jamais effacées à la lecture
    company: text(''),
    siret: text('', { format: value => /^\d{14}$/.test(value.replace(/\s/g, '')) ? null : '14 chiffres attendus', keepInvalid: true }),
    address: text(''),
  },
  'site.features': { desserts: flag(false), reviews: flag(true), featuredOnHome: flag(true) },
  'site.pitch': { title: text(DEFAULT_BRAND.tagline, { required: true }), text: text('') },
}

export type SettingKey = keyof typeof FIELDS
type Values<F> = { [K in keyof F]: F[K] extends Field<infer T> ? T : never }
export type SiteSettings = { [K in SettingKey]: Values<(typeof FIELDS)[K]> } & {
  /** `site.contact.phone` prêt à composer, toujours valide */
  phoneE164: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Ne suit pas le prototype : « constructor » n'est pas un champ */
function own<T>(table: Record<string, T>, key: string): T | undefined {
  return Object.hasOwn(table, key) ? table[key] : undefined
}
const fieldsOf = (key: string) => own<Record<string, Field<unknown>>>(FIELDS, key)

// ─── Lecture ──────────────────────────────────────────────────────────────

/**
 * Réglages complets et typés, quoi que contienne la base : un champ absent ou
 * inutilisable prend sa valeur par défaut, et `report` est prévenu.
 */
export function parseSettings(stored: unknown, report?: (path: string, problem: string) => void): SiteSettings {
  const source = isRecord(stored) ? stored : {}
  const sections = Object.entries<Record<string, Field<unknown>>>(FIELDS).map(([key, fields]) => {
    const value = source[key] ?? {}
    if (!isRecord(value)) report?.(key, 'objet attendu')
    const section = isRecord(value) ? value : {}
    return [key, Object.fromEntries(Object.entries(fields).map(([name, field]) => {
      const raw = section[name] ?? undefined
      const problem = raw === undefined ? null : field.check(raw)
      if (problem) report?.(`${key}.${name}`, problem)
      return [name, field.read(raw)]
    }))]
  })
  const settings = Object.fromEntries(sections) as Omit<SiteSettings, 'phoneE164'>
  return { ...settings, phoneE164: toE164(settings['site.contact'].phone)! }
}

export const DEFAULT_SETTINGS = parseSettings({})

// ─── Écriture ─────────────────────────────────────────────────────────────

export interface SettingProblem {
  field: string
  message: string
}

export const isSettingKey = (key: string): key is SettingKey => fieldsOf(key) !== undefined

/** Champ oui / non */
export const isFlagField = (key: string, field: string) => typeof own(fieldsOf(key) ?? {}, field)?.fallback === 'boolean'

/**
 * Champs refusés dans une modification. Une valeur identique à celle en base
 * passe toujours : une ancienne saisie ne bloque pas le reste du formulaire.
 */
export function settingProblems(key: SettingKey, stored: unknown, patch: Record<string, unknown>): SettingProblem[] {
  const fields = fieldsOf(key)!
  const base = isRecord(stored) ? stored : {}
  return Object.entries(patch).flatMap(([field, value]) => {
    if (Object.hasOwn(base, field) && JSON.stringify(value) === JSON.stringify(base[field])) return []
    const known = own(fields, field)
    const message = known ? known.check(value) : `champ inconnu. Champs possibles : ${Object.keys(fields).join(', ')}`
    return message ? [{ field, message }] : []
  })
}

/** Un texte nul (cellule Excel vide, ancienne sauvegarde) vaut un texte vide */
function withoutNulls(key: SettingKey, value: Record<string, unknown>) {
  const fields = fieldsOf(key)!
  return Object.fromEntries(Object.entries(value).map(([field, v]) =>
    [field, v === null && typeof own(fields, field)?.fallback === 'string' ? '' : v]))
}

/** Prépare la valeur d'un réglage venu d'un fichier, et dit ce qui empêche de l'écrire */
export function checkReplacement(key: SettingKey, stored: unknown, value: unknown): SettingProblem[] {
  if (!isRecord(value)) return [{ field: '', message: 'objet attendu' }]
  return settingProblems(key, stored, withoutNulls(key, value))
}

/** Champs renseignés en base que `value` ne cite pas : un remplacement les efface */
export function droppedFields(stored: unknown, value: unknown): string[] {
  if (!isRecord(stored) || !isRecord(value)) return []
  return Object.keys(stored).filter(field => (stored[field] ?? '') !== '' && !Object.hasOwn(value, field))
}

/**
 * Valeur à enregistrer, ou une erreur lisible. `merge` conserve les champs
 * absents ; `replace` remplace toute la valeur (import, restauration).
 */
export function nextSetting(key: string, stored: unknown, input: unknown, mode: 'merge' | 'replace' = 'merge'): Record<string, unknown> {
  if (!isSettingKey(key)) throw new Error(`réglage inconnu « ${key} ». Réglages possibles : ${Object.keys(FIELDS).join(', ')}`)
  if (!isRecord(input)) throw new Error(`« ${key} » attend un objet avec les seuls champs à modifier`)
  const value = mode === 'replace' ? withoutNulls(key, input) : input
  const problems = settingProblems(key, stored, value)
  if (problems.length) throw new Error(problems.map(p => `« ${key}.${p.field} » : ${p.message}`).join(' ; '))
  return mode === 'merge' && isRecord(stored) ? { ...stored, ...value } : value
}

// ─── Libellés ─────────────────────────────────────────────────────────────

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
