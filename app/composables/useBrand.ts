import { resolveBrand } from '~~/shared/domain/brand'

/** Identité de marque centralisée depuis les réglages (`site.brand`) */
export function useBrand() {
  const { data } = useSite()
  return computed(() => {
    const settings = (data.value?.settings ?? {}) as Record<string, unknown>
    return resolveBrand(settings)
  })
}
