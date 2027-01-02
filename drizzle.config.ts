import { defineConfig } from 'drizzle-kit'

export default defineConfig({
  dialect: 'turso',
  schema: './server/database/schema.ts',
  out: './server/database/migrations',
  dbCredentials: {
    url: process.env.DB_URL || process.env.NUXT_DB_URL || 'file:.data/mich.db',
    authToken: process.env.DB_AUTH_TOKEN || process.env.NUXT_DB_AUTH_TOKEN,
  },
})
