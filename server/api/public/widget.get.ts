import { loadPublicSnapshot } from '../../services/catalog'

/** Données du widget PWA « Ce soir » (Adaptive Card) */
export default defineEventHandler(async (event) => {
  const snap = await loadPublicSnapshot(await readyDb())
  setResponseHeader(event, 'Cache-Control', 'public, max-age=0, s-maxage=300')
  const next = snap.nextOpening
  const closure = snap.closure
  const contact = (snap.settings['site.contact'] ?? {}) as { phone?: string }
  const phone = (contact.phone ?? '07 88 52 91 78').replace(/\D/g, '').replace(/^0/, '+33')
  const siteUrl = getSiteConfig(event).url ?? getRequestURL(event).origin

  if (closure) {
    const reopening = next ? `Réouverture ${next.label.toLowerCase()} dès ${next.openingLabel} à ${next.city}` : null
    const detail = [closure.note, reopening].filter(Boolean).join(' · ') || 'À très vite !'
    return {
      label: 'FERMETURE EXCEPTIONNELLE',
      title: closure.title,
      detail,
      phoneHref: `tel:${phone}`,
      directions: `${siteUrl}/nous-trouver`,
    }
  }

  return {
    label: next?.isTonight ? 'CE SOIR' : 'PROCHAINE OUVERTURE',
    title: next?.city ?? 'Fermé',
    detail: next ? `${next.location.name} · dès ${next.openingLabel}` : 'À très vite !',
    phoneHref: `tel:${phone}`,
    directions: next ? `https://www.google.com/maps/dir/?api=1&destination=${next.location.lat},${next.location.lng}` : `${siteUrl}/nous-trouver`,
  }
})
