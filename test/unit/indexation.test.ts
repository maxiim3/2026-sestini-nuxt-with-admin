import { describe, expect, it } from 'vitest'
import { DEFAULT_BRAND, resolveBrand, resolveMailFrom, resolveSiteUrl } from '../../shared/domain/brand'
import { isSiteLive, NOINDEX_ROBOTS_HEADER, resolveSiteIndexation } from '../../shared/domain/indexation'

describe('garde d\'indexation MICH_SITE_LIVE', () => {
  it('désactive l\'indexation par défaut (MICH_SITE_LIVE absent ou !== \'true\')', () => {
    expect(isSiteLive()).toBe(false)
    expect(isSiteLive({})).toBe(false)
    expect(isSiteLive({ MICH_SITE_LIVE: '' })).toBe(false)
    expect(isSiteLive({ MICH_SITE_LIVE: 'false' })).toBe(false)
    expect(isSiteLive({ MICH_SITE_LIVE: '0' })).toBe(false)
    expect(isSiteLive({ MICH_SITE_LIVE: '1' })).toBe(false)
    expect(isSiteLive({ MICH_SITE_LIVE: 'TRUE' })).toBe(false)

    const cfg = resolveSiteIndexation({})
    expect(cfg.indexable).toBe(false)
    expect(cfg.robotsHeader).toBe(NOINDEX_ROBOTS_HEADER)
    expect(cfg.sitemapEnabled).toBe(false)
    expect(cfg.robotsGroups).toEqual([{ userAgent: '*', disallow: ['/'] }])
  })

  it('active le comportement SEO normal lorsque MICH_SITE_LIVE === \'true\'', () => {
    expect(isSiteLive({ MICH_SITE_LIVE: 'true' })).toBe(true)

    const cfg = resolveSiteIndexation({ MICH_SITE_LIVE: 'true' })
    expect(cfg.indexable).toBe(true)
    expect(cfg.robotsHeader).toBeUndefined()
    expect(cfg.sitemapEnabled).toBe(true)
    expect(cfg.robotsGroups).toHaveLength(2)
    expect(cfg.robotsGroups[0]).toMatchObject({
      userAgent: '*',
      allow: ['/'],
      disallow: expect.arrayContaining(['/atelier', '/api', '/mcp', '/print', '/confirmer', '/gain']),
    })
  })
})

describe('domaine canonique et identité de marque centralisée', () => {
  it('expose les valeurs par défaut Mich Pizza et www.mich-pizza.fr', () => {
    expect(DEFAULT_BRAND.name).toBe('Mich Pizza')
    expect(DEFAULT_BRAND.shortName).toBe('Mich')
    expect(DEFAULT_BRAND.siteUrl).toBe('https://www.mich-pizza.fr')
    expect(DEFAULT_BRAND.domain).toBe('www.mich-pizza.fr')
    expect(DEFAULT_BRAND.mailFromAddress).toBe('atelier@mich-pizza.fr')
    expect(DEFAULT_BRAND.mailFrom).toBe('Mich Pizza <atelier@mich-pizza.fr>')
  })

  it('pilote l\'URL canonique par NUXT_SITE_URL et normalise le slash final', () => {
    expect(resolveSiteUrl()).toBe('https://www.mich-pizza.fr')
    expect(resolveSiteUrl({ NUXT_SITE_URL: '' })).toBe('https://www.mich-pizza.fr')
    expect(resolveSiteUrl({ NUXT_SITE_URL: 'https://preview.mich-pizza.fr/' })).toBe('https://preview.mich-pizza.fr')
    expect(resolveSiteUrl({ NUXT_SITE_URL: '  https://www.mich-pizza.fr///  ' })).toBe('https://www.mich-pizza.fr')
  })

  it('pilote l\'expéditeur Resend par NUXT_RESEND_FROM avec repli sur atelier@mich-pizza.fr', () => {
    expect(resolveMailFrom()).toBe('Mich Pizza <atelier@mich-pizza.fr>')
    expect(resolveMailFrom({ NUXT_RESEND_FROM: '  ' })).toBe('Mich Pizza <atelier@mich-pizza.fr>')
    expect(resolveMailFrom({ NUXT_RESEND_FROM: 'Test <test@mich-pizza.fr>' })).toBe('Test <test@mich-pizza.fr>')
  })

  it('résout la marque depuis site.brand avec repli sur DEFAULT_BRAND', () => {
    expect(resolveBrand()).toEqual({
      name: 'Mich Pizza',
      shortName: 'Mich',
      tagline: 'La pizza au feu de bois',
    })
    expect(resolveBrand({ 'site.brand': { name: 'Autre Enseigne' } })).toEqual({
      name: 'Autre Enseigne',
      shortName: 'Mich',
      tagline: 'La pizza au feu de bois',
    })
  })
})
