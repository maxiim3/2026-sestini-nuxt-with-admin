import { CHANGESETS_LIMIT } from '~~/shared/domain/constants'
import { formatParis, parisDay } from '~~/shared/domain/dates'
import type { Operation } from '~~/shared/schemas'

/**
 * Écritures de l'atelier. Tout passe par /api/admin/operations : publication
 * directe (avec historique) ou brouillon à valider.
 */
export function useAdminWrite() {
  const toast = useToast()
  const pending = ref(false)

  async function apply(title: string, operations: Operation[], options: { mode?: 'publish' | 'draft', silent?: boolean } = {}) {
    pending.value = true
    try {
      const result = await $fetch('/api/admin/operations', {
        method: 'POST',
        body: { title, operations, mode: options.mode ?? 'publish' },
      })
      if (!options.silent) {
        toast.add({
          title: options.mode === 'draft' ? 'Brouillon créé' : 'Publié',
          description: title,
          color: 'success',
          icon: options.mode === 'draft' ? 'i-lucide-file-pen' : 'i-lucide-check',
        })
      }
      await refreshNuxtData()
      return result
    }
    catch (error) {
      const err = error as { data?: { data?: { message?: string }, statusMessage?: string } }
      toast.add({
        title: 'Impossible d\'enregistrer',
        description: err.data?.data?.message ?? err.data?.statusMessage ?? String(error),
        color: 'error',
        icon: 'i-lucide-triangle-alert',
      })
      throw error
    }
    finally {
      pending.value = false
    }
  }

  return { apply, pending }
}

let lastTurn: Promise<void> = Promise.resolve()
/**
 * Fait passer une requête après les précédentes. Relire un brouillon ouvre une
 * transaction d'écriture : deux à la fois, ou une publication au même moment, se gêneraient.
 */
export function adminTurn(request: () => Promise<void>): Promise<void> {
  const turn = lastTurn.then(request)
  lastTurn = turn.catch(() => {})
  return turn
}

/** Message lisible d'une erreur renvoyée par l'API de l'atelier */
export function adminErrorText(error: unknown) {
  const err = error as { data?: { data?: { message?: string }, statusMessage?: string }, message?: string }
  const text = err?.data?.data?.message ?? err?.data?.statusMessage ?? err?.message ?? String(error)
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** Nombre affiché pour une liste de changements : « 30+ » quand elle atteint la limite de chargement */
export function changesetCount(list: unknown[]) {
  return list.length < CHANGESETS_LIMIT ? String(list.length) : `${CHANGESETS_LIMIT}+`
}

/** Nom français de chaque type de fiche */
export const ENTITY_LABELS: Record<string, string> = {
  pizza: 'Pizza',
  pizzaIngredients: 'Ingrédients d\'une pizza',
  ingredient: 'Ingrédient',
  menu: 'Carte',
  menuItems: 'Composition de carte',
  featured: 'Pizza du moment',
  drink: 'Boisson',
  supplement: 'Supplément',
  dessert: 'Dessert',
  location: 'Lieu',
  season: 'Saison',
  scheduleSlots: 'Semaine type',
  scheduleException: 'Exception d\'horaires',
  modalMessage: 'Message',
  setting: 'Réglage',
}

export const ADMIN_HOME = { label: 'Accueil', icon: 'i-lucide-house', to: '/atelier' }

/** Pages d'édition, regroupées sous « Avancé » */
export const ADMIN_NAV = [
  { label: 'Vue d\'ensemble', icon: 'i-lucide-layout-dashboard', to: '/atelier/vue-ensemble' },
  { label: 'La carte', icon: 'i-lucide-pizza', to: '/atelier/carte' },
  { label: 'Pizza du moment', icon: 'i-lucide-flame', to: '/atelier/pizza-du-moment' },
  { label: 'Ingrédients', icon: 'i-lucide-carrot', to: '/atelier/ingredients' },
  { label: 'Boissons & suppléments', icon: 'i-lucide-wine', to: '/atelier/boissons' },
  { label: 'Lieux & horaires', icon: 'i-lucide-calendar-clock', to: '/atelier/horaires' },
  { label: 'Messages', icon: 'i-lucide-megaphone', to: '/atelier/messages' },
  { label: 'Jeux', icon: 'i-lucide-gift', to: '/atelier/jeux' },
  { label: 'Abonnés', icon: 'i-lucide-mail', to: '/atelier/abonnes' },
  { label: 'Impression', icon: 'i-lucide-printer', to: '/atelier/impression' },
  { label: 'Brouillons', icon: 'i-lucide-file-pen', to: '/atelier/brouillons' },
  { label: 'Historique', icon: 'i-lucide-history', to: '/atelier/historique' },
  { label: 'IA & MCP', icon: 'i-lucide-bot', to: '/atelier/ia' },
  { label: 'Sauvegarde', icon: 'i-lucide-database-backup', to: '/atelier/sauvegarde' },
  { label: 'Réglages', icon: 'i-lucide-settings', to: '/atelier/reglages' },
]

export function euros(cents: number) {
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(cents / 100)
}

export function dateTimeFr(iso: string | null | undefined) {
  if (!iso) return '—'
  return formatParis(iso, { dateStyle: 'medium', timeStyle: 'short' })
}

export function dateFr(iso: string | null | undefined) {
  if (!iso) return '—'
  const [y, m, d] = parisDay(iso).split('-').map(Number) as [number, number, number]
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, d)))
}
