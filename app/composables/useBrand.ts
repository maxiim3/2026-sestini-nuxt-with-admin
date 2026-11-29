/** Identité de marque centralisée depuis les réglages (`site.brand`) */
export function useBrand() {
  const { data } = useSite()
  return computed(() => {
    const settings = (data.value?.settings ?? {}) as Record<string, unknown>
    const brand = (settings['site.brand'] ?? {}) as { name?: string, shortName?: string, tagline?: string }
    return {
      name: brand.name || 'Sestini Pizza',
      shortName: brand.shortName || 'Sestini',
      tagline: brand.tagline || 'La pizza au feu de bois',
    }
  })
}
