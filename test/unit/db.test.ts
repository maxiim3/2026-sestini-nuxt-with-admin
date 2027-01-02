import { describe, expect, it } from 'vitest'
import { resolveDefaultDatabaseUrl } from '../../server/utils/db'

describe('résolution de l’URL SQLite par défaut', () => {
  it('conserve une URL explicite même sur Vercel ou avec une ancienne base locale', () => {
    const url = resolveDefaultDatabaseUrl(
      { dbUrl: 'libsql://example.turso.io', vercel: '1' },
      path => path === '.data/sestini.db',
    )
    expect(url).toBe('libsql://example.turso.io')
  })

  it('utilise /tmp/mich.db sur Vercel sans URL explicite', () => {
    const url = resolveDefaultDatabaseUrl(
      { vercel: '1' },
      path => path === '.data/sestini.db',
    )
    expect(url).toBe('file:/tmp/mich.db')
  })

  it('bascule sur .data/sestini.db si seule l’ancienne base existe', () => {
    const url = resolveDefaultDatabaseUrl(
      {},
      path => path === '.data/sestini.db',
    )
    expect(url).toBe('file:.data/sestini.db')
  })

  it('utilise .data/mich.db quand les deux bases existent ou qu’aucune n’existe', () => {
    expect(resolveDefaultDatabaseUrl({}, () => true)).toBe('file:.data/mich.db')
    expect(resolveDefaultDatabaseUrl({}, () => false)).toBe('file:.data/mich.db')
  })
})
