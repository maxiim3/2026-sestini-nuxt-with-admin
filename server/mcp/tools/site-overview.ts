import { loadPendingDrafts, loadRecentChanges } from '../../services/admin'
import { loadPublicSnapshot } from '../../services/catalog'
import { isDemoDatabase } from '../../utils/db'
import { defineNoArgTool } from '../../utils/mcp-tools'

export default defineNoArgTool({
  name: 'site_overview',
  description: 'Vue d\'ensemble en un appel : ce qui est en ligne (ce soir, fermeture en cours, 14 prochains jours, carte active, pizza du moment, message du bandeau, marque et contact), les derniers changements publiés, les brouillons en attente et les droits d\'accès (access). À appeler en premier.',
  annotations: { readOnlyHint: true },
  handler: async ({ db, auth, origin }) => {
    const [snap, recentChanges, pendingDrafts] = await Promise.all([
      loadPublicSnapshot(db),
      loadRecentChanges(db),
      loadPendingDrafts(db),
    ])
    return {
      demoDatabase: isDemoDatabase(),
      access: { label: auth.label, role: auth.role, canPublish: true },
      brand: snap.settings['site.brand'],
      contact: snap.settings['site.contact'],
      tonight: snap.tonight,
      closure: snap.closure,
      next14Days: snap.week.map(d => ({ date: d.date, open: d.open, city: d.location?.city ?? null, place: d.location?.name ?? null, opensAt: d.opensAt, exception: d.exception ? { kind: d.exception.kind, note: d.exception.note } : null })),
      activeMenu: snap.menu ? { id: snap.menu.id, name: snap.menu.name, sections: snap.menu.sections.map(sec => ({ section: sec.section, pizzas: sec.pizzas.map(p => `${p.name} (${p.priceCents / 100} €)`) })) } : null,
      featured: snap.featured.map(f => ({ id: f.id, title: f.title, pizza: f.pizza.name, startsOn: f.startsOn, endsOn: f.endsOn, showInModal: f.showInModal })),
      modal: snap.modal ? { id: snap.modal.id, kind: snap.modal.kind, title: snap.modal.title } : null,
      recentChanges,
      pendingDrafts,
      urls: { site: origin, menu: `${origin}/la-carte`, findUs: `${origin}/nous-trouver` },
    }
  },
})
