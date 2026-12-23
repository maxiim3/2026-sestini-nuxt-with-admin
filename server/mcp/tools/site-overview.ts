import { resolveBrand } from '../../../shared/domain/brand'
import { loadPendingDrafts, loadRecentChanges } from '../../services/admin'
import { loadPublicSnapshot } from '../../services/catalog'

export default defineMcpTool({
  name: 'site_overview',
  description: 'Vue d\'ensemble en un appel : ce qui est en ligne (ce soir, fermeture en cours, 14 prochains jours, carte active, pizza du moment, message du bandeau, marque et contact), les derniers changements publiés, les brouillons en attente et les droits de votre jeton (access). À appeler en premier.',
  inputSchema: {},
  annotations: { readOnlyHint: true },
  handler: async () => mcpCall('site_overview', {}, 'read', async ({ db, auth }) => {
    const [snap, recentChanges, pendingDrafts] = await Promise.all([loadPublicSnapshot(db), loadRecentChanges(db), loadPendingDrafts(db)])
    const origin = getRequestURL(useEvent()).origin
    return {
      demoDatabase: isDemoDatabase(),
      access: { token: auth.label, scopes: auth.scopes, canPublish: auth.scopes.includes('publish') },
      brand: resolveBrand(snap.settings),
      contact: snap.settings['site.contact'] ?? {},
      tonight: snap.tonight,
      closure: snap.closure,
      next14Days: snap.week.map(d => ({ date: d.date, open: d.open, city: d.location?.city ?? null, place: d.location?.name ?? null, opensAt: d.opensAt, exception: d.exception ? { kind: d.exception.kind, note: d.exception.note } : null })),
      activeMenu: snap.menu ? { id: snap.menu.id, name: snap.menu.name, sections: snap.menu.sections.map(sec => ({ section: sec.section, pizzas: sec.pizzas.map(p => `${p.name} (${p.priceCents / 100} €)`) })) } : null,
      featured: snap.featured.map(f => ({ id: f.id, title: f.title, pizza: f.pizza.name, startsOn: f.startsOn, endsOn: f.endsOn, showInModal: f.showInModal })),
      modal: snap.modal ? { id: snap.modal.id, kind: snap.modal.kind, title: snap.modal.title } : null,
      recentChanges,
      pendingDrafts,
      urls: { site: origin, menu: `${origin}/la-carte`, findUs: `${origin}/nous-trouver`, drafts: `${origin}/atelier/brouillons` },
    }
  }),
})
