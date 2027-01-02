import { z } from 'zod'
import { loadAdminMenus } from '../../services/admin'
import { loadMenu } from '../../services/catalog'
import { defineTool, strictInput } from '../../utils/mcp-tools'

export default defineTool({
  name: 'get_menu',
  description: 'Carte détaillée (pizzas par section avec id, slug, base, prix en centimes, ingrédients avant/après cuisson, allergens = total affiché au public, extraAllergens = la part ajoutée à la main). Sans menuId : la carte active. Avec listOnly : la liste de toutes les cartes (actives, en préparation, archivées).',
  inputSchema: strictInput({
    menuId: z.string().optional().describe('Id ou slug de la carte'),
    listOnly: z.boolean().optional(),
  }),
  annotations: { readOnlyHint: true },
  handler: async (input, { db }) => {
    const menus = await loadAdminMenus(db)
    if (input.listOnly) return menus.map(m => ({ id: m.id, slug: m.slug, name: m.name, status: m.status, activatesOn: m.activatesOn, pizzaCount: m.items.length }))
    const id = input.menuId ? menus.find(m => m.id === input.menuId || m.slug === input.menuId)?.id : undefined
    if (input.menuId && !id) throw new Error(`Carte introuvable : ${input.menuId}`)
    const menu = await loadMenu(db, id)
    if (!menu) return 'Aucune carte active.'
    return {
      ...menu,
      sections: menu.sections.map(sec => ({
        section: sec.section,
        pizzas: sec.pizzas.map(p => ({
          id: p.id,
          slug: p.slug,
          name: p.name,
          baseKind: p.baseKind,
          baseLabel: p.baseLabel,
          priceCents: p.priceCents,
          avant: p.avant.map(i => i.name),
          apres: p.apres.map(i => i.name),
          allergens: p.allergens,
          extraAllergens: p.extraAllergens,
          tags: p.tags,
          translated: Boolean(p.i18n?.en?.name || p.i18n?.en?.baseLabel),
        })),
      })),
    }
  },
})
