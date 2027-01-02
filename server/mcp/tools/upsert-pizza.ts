import { z } from 'zod'
import { ALLERGENS, BASE_KINDS, MENU_SECTIONS } from '../../../shared/domain/constants'
import { slugify } from '../../../shared/domain/text'
import { translationsSchema, type Operation } from '../../../shared/schemas'
import { loadAdminMenus } from '../../services/admin'
import { loadPizzas } from '../../services/catalog'
import { defineTool, mcpWrite, publishFlag, strictInput } from '../../utils/mcp-tools'

type I18n = Record<string, Record<string, string>>

/** Traductions envoyées par-dessus les existantes, sans effacer les autres langues ni champs */
function mergeTranslations(before: unknown, patch: Partial<I18n>): I18n {
  const out: I18n = { ...before as I18n | null }
  for (const [locale, fields] of Object.entries(patch)) out[locale] = { ...out[locale], ...fields }
  return out
}

export default defineTool({
  name: 'upsert_pizza',
  description: `Crée ou modifie une pizza, et peut l'ajouter à une carte (par défaut la carte active).
- Modifier : idOrSlug + les seuls champs à changer. Tout champ omis est conservé (ingrédients et allergènes compris) ; avant / apres / extraAllergens remplacent la liste entière quand ils sont fournis ; i18n est fusionné langue par langue.
- Créer : sans idOrSlug ; name, baseKind, baseLabel, priceEuros et avant sont requis.`,
  inputSchema: strictInput({
    idOrSlug: z.string().optional().describe('Pizza existante à modifier (id ou slug). Introuvable = erreur, jamais une création.'),
    name: z.string().optional(),
    baseKind: z.enum(BASE_KINDS).optional(),
    baseLabel: z.string().optional(),
    priceEuros: z.number().positive().optional().describe('Prix en euros, ex. 12.5'),
    avant: z.array(z.string()).optional().describe('Ingrédients avant cuisson, liste complète'),
    apres: z.array(z.string()).optional().describe('Ingrédients après cuisson, liste complète'),
    extraAllergens: z.array(z.enum(ALLERGENS)).optional().describe('Allergènes ajoutés à la main, en plus de ceux des ingrédients. Liste complète ; [] les retire.'),
    i18n: translationsSchema,
    addToMenu: z.strictObject({
      menuId: z.string().optional().describe('Id ou slug ; défaut : carte active'),
      section: z.enum(MENU_SECTIONS),
    }).optional(),
    publish: z.boolean().default(false).describe(publishFlag.describe),
  }),
  handler: async (input, ctx) => {
    const pizzas = await loadPizzas(ctx.db)
    const key = input.idOrSlug ?? slugify(input.name ?? '')
    const existing = pizzas.find(p => p.id === key || p.slug === key)
    if (input.idOrSlug && !existing) {
      const words = slugify(input.idOrSlug).split('-').filter(w => w.length > 3)
      const close = pizzas.filter(p => words.some(w => p.slug.includes(w.slice(0, 4)))).map(p => p.slug).slice(0, 5)
      throw new Error(`Pizza introuvable : ${input.idOrSlug}.${close.length ? ` Proches : ${close.join(', ')}.` : ''} Cherchez avec search_catalog, ou omettez idOrSlug pour créer.`)
    }
    if (!input.idOrSlug && existing) throw new Error(`La pizza « ${existing.name} » existe déjà : passez idOrSlug: "${existing.slug}" pour la modifier.`)
    if (!existing) {
      const missing = (['name', 'baseKind', 'baseLabel', 'priceEuros', 'avant'] as const).filter(k => input[k] === undefined)
      if (missing.length) throw new Error(`Champs requis pour créer une pizza : ${missing.join(', ')}`)
    }

    const data = Object.fromEntries(Object.entries({
      name: input.name,
      baseKind: input.baseKind,
      baseLabel: input.baseLabel,
      priceCents: input.priceEuros === undefined ? undefined : Math.round(input.priceEuros * 100),
      extraAllergens: input.extraAllergens,
      i18n: input.i18n ? mergeTranslations(existing?.i18n, input.i18n) : input.i18n,
    }).filter(([, v]) => v !== undefined))
    const ref = existing?.id ?? '$pizza'
    const ops: Operation[] = []
    if (!existing) ops.push({ op: 'create', entity: 'pizza', ref: '$pizza', data: { ...data, slug: slugify(input.name!) } })
    else if (Object.keys(data).length) ops.push({ op: 'update', entity: 'pizza', id: existing.id, data })
    if (input.avant || input.apres) {
      ops.push({ op: 'setPizzaIngredients', pizzaId: ref, avant: input.avant ?? existing?.avant.map(i => i.id) ?? [], apres: input.apres ?? existing?.apres.map(i => i.id) ?? [] })
    }

    if (input.addToMenu) {
      const menus = await loadAdminMenus(ctx.db)
      const menu = input.addToMenu.menuId ? menus.find(m => m.id === input.addToMenu!.menuId || m.slug === input.addToMenu!.menuId) : menus.find(m => m.status === 'active')
      if (!menu) throw new Error('Carte introuvable')
      const items = menu.items.filter(i => i.pizzaId !== existing?.id).map(i => ({ pizzaId: i.pizzaId, section: i.section, position: i.position }))
      items.push({ pizzaId: ref, section: input.addToMenu.section, position: items.filter(i => i.section === input.addToMenu!.section).length })
      ops.push({ op: 'setMenuItems', menuId: menu.id, items })
    }
    if (!ops.length) throw new Error('Aucun champ à modifier.')
    return mcpWrite(ctx, `${existing ? 'Modification' : 'Création'} de la pizza ${input.name ?? existing?.name}`, ops, input.publish)
  },
})
