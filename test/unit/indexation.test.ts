import { describe, expect, it } from 'vitest'
import { DEFAULT_BRAND, resolveMailFrom, resolveSiteUrl } from '../../shared/domain/brand'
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

  it('pilote l\'URL canonique par SITE_URL (avec repli NUXT_SITE_URL) et normalise le slash final', () => {
    expect(resolveSiteUrl()).toBe('https://www.mich-pizza.fr')
    expect(resolveSiteUrl({ NUXT_SITE_URL: '' })).toBe('https://www.mich-pizza.fr')
    expect(resolveSiteUrl({ NUXT_SITE_URL: 'https://preview.mich-pizza.fr/' })).toBe('https://preview.mich-pizza.fr')
    expect(resolveSiteUrl({ NUXT_SITE_URL: '  https://www.mich-pizza.fr///  ' })).toBe('https://www.mich-pizza.fr')
    expect(resolveSiteUrl({ SITE_URL: 'https://astro.mich-pizza.fr/', NUXT_SITE_URL: 'https://old.mich-pizza.fr' })).toBe('https://astro.mich-pizza.fr')
  })

  it('pilote l\'expéditeur Resend par RESEND_FROM (avec repli NUXT_RESEND_FROM) sur atelier@mich-pizza.fr', () => {
    expect(resolveMailFrom()).toBe('Mich Pizza <atelier@mich-pizza.fr>')
    expect(resolveMailFrom({ NUXT_RESEND_FROM: '  ' })).toBe('Mich Pizza <atelier@mich-pizza.fr>')
    expect(resolveMailFrom({ NUXT_RESEND_FROM: 'Test <test@mich-pizza.fr>' })).toBe('Test <test@mich-pizza.fr>')
    expect(resolveMailFrom({ RESEND_FROM: 'Astro <astro@mich-pizza.fr>', NUXT_RESEND_FROM: 'Old <old@mich-pizza.fr>' })).toBe('Astro <astro@mich-pizza.fr>')
  })
})
