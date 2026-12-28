/** Les prix sont stockés en centimes */
export function formatPrice(cents: number, locale = 'fr-FR'): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
  }).format(cents / 100)
}

export function eurosToCents(euros: number): number {
  return Math.round(euros * 100)
}

/** Du moins cher au plus cher, pizza du moment comprise ; undefined sans aucune pizza */
export function priceRange(source: {
  menu?: { sections: { pizzas: { priceCents: number }[] }[] } | null
  featured?: { pizza: { priceCents: number } }[]
}, separator = ' - '): string | undefined {
  const prices = [
    ...(source.menu?.sections.flatMap(s => s.pizzas.map(p => p.priceCents)) ?? []),
    ...(source.featured?.map(f => f.pizza.priceCents) ?? []),
  ]
  return prices.length ? `${formatPrice(Math.min(...prices))}${separator}${formatPrice(Math.max(...prices))}` : undefined
}
