import { DEFAULT_BRAND } from '~~/shared/domain/brand'
import { normalizeLegalContact } from '~~/shared/domain/legal'

/** Instantané public du site (carte, horaires, modale…), partagé par toutes les pages */
export function useSite() {
  return useFetch('/api/public/site', {
    key: 'site',
    dedupe: 'defer',
  })
}

export type Site = NonNullable<Awaited<ReturnType<typeof useSite>>['data']['value']>
export type SitePizza = NonNullable<Site['menu']>['sections'][number]['pizzas'][number]
export type SiteDay = Site['week'][number]

/** Fermeture exceptionnelle en cours : toute action « Appeler » ou « Itinéraire » se masque (ADR-0001 §5) */
export function useClosure() {
  const { data } = useSite()
  return computed(() => data.value?.closure ?? null)
}

/** Coordonnées de contact depuis les réglages */
export function useContact() {
  const { data } = useSite()
  return computed(() => {
    const settings = (data.value?.settings ?? {}) as Record<string, unknown>
    const contact = (settings['site.contact'] ?? {}) as { phone?: string, email?: string, instagram?: string, facebook?: string, company?: string, siret?: string, address?: string }
    const phone = contact.phone ?? '07 88 52 91 78'
    const legal = normalizeLegalContact(contact)
    return {
      phone,
      phoneHref: `tel:${internationalPhone(phone)}`,
      email: contact.email ?? DEFAULT_BRAND.mailFromAddress,
      instagram: contact.instagram ?? '',
      facebook: contact.facebook ?? '',
      company: legal.company,
      siret: legal.siret,
      address: legal.address,
    }
  })
}
