import { createClient } from '@libsql/client'

export const E2E_ASTRO_DB_URL = process.env.DB_URL || 'file:.data/e2e/mich.db'

export function parisDate(offsetDays = 0): string {
  return new Date(Date.now() + offsetDays * 86_400_000).toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' })
}

export function openE2eDb() {
  return createClient({ url: E2E_ASTRO_DB_URL })
}

export async function insertClosure(note = 'Fermeture e2e astro'): Promise<string> {
  const client = openE2eDb()
  const id = `e2e-closure-${Date.now()}`
  const now = new Date().toISOString()
  try {
    await client.execute({
      sql: `INSERT INTO schedule_exceptions (id, kind, starts_on, ends_on, note, i18n, created_at, updated_at)
            VALUES (?, 'closed', ?, ?, ?, '{}', ?, ?)`,
      args: [id, parisDate(0), parisDate(1), note, now, now],
    })
    return id
  }
  finally {
    client.close()
  }
}

export async function deleteClosure(id: string): Promise<void> {
  const client = openE2eDb()
  try {
    await client.execute({ sql: 'DELETE FROM schedule_exceptions WHERE id = ?', args: [id] })
  }
  finally {
    client.close()
  }
}

export async function insertModalMessage(opts: {
  id?: string
  kind?: string
  title: string
  body: string
  ctas: { label: string, href: string, variant?: string }[]
  priority?: number
}): Promise<string> {
  const client = openE2eDb()
  const id = opts.id ?? `e2e-modal-${Date.now()}`
  const now = new Date().toISOString()
  try {
    await client.execute({
      sql: `INSERT INTO modal_messages (id, kind, title, body, ctas, priority, enabled, i18n, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, 1, '{}', ?, ?)`,
      args: [id, opts.kind ?? 'info', opts.title, opts.body, JSON.stringify(opts.ctas), opts.priority ?? 1000, now, now],
    })
    return id
  }
  finally {
    client.close()
  }
}

export async function deleteModalMessage(id: string): Promise<void> {
  const client = openE2eDb()
  try {
    await client.execute({ sql: 'DELETE FROM modal_messages WHERE id = ?', args: [id] })
  }
  finally {
    client.close()
  }
}

export async function insertActiveFeaturedPizza(): Promise<string> {
  const client = openE2eDb()
  const id = `e2e-pdm-${Date.now()}`
  const now = new Date().toISOString()
  try {
    const res = await client.execute(`SELECT id FROM pizzas WHERE archived_at IS NULL LIMIT 1`)
    const pizzaId = String(res.rows[0]?.id ?? '')
    if (!pizzaId) throw new Error('No active pizza found to feature')
    await client.execute({
      sql: `INSERT INTO featured_pizzas (id, pizza_id, title, pitch, starts_on, ends_on, show_on_home, show_on_menu, show_in_modal, priority, i18n, created_at, updated_at)
            VALUES (?, ?, 'Pizza du moment e2e', 'Création e2e', ?, ?, 1, 1, 0, 100, '{}', ?, ?)`,
      args: [id, pizzaId, parisDate(-1), parisDate(2), now, now],
    })
    return id
  }
  finally {
    client.close()
  }
}

export async function deleteFeaturedPizza(id: string): Promise<void> {
  const client = openE2eDb()
  try {
    await client.execute({ sql: 'DELETE FROM featured_pizzas WHERE id = ?', args: [id] })
  }
  finally {
    client.close()
  }
}
