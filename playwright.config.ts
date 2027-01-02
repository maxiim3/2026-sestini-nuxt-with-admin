import { existsSync } from 'node:fs'
import { defineConfig, devices } from '@playwright/test'

const port = Number(process.env.E2E_PORT || 3466)
const systemChrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const executablePath = process.env.CHROMIUM_PATH || (existsSync(systemChrome) ? systemChrome : undefined)
const mcpToken = process.env.MICH_MCP_TOKEN || 'e2e-owner-bearer-token-0123456789abcdef0123456789'

export default defineConfig({
  testDir: 'test/e2e',
  testMatch: /.*\.spec\.ts/,
  timeout: 45_000,
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    trace: 'retain-on-failure',
    launchOptions: executablePath ? { executablePath } : {},
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: {
    command: 'rm -rf .data/e2e && mkdir -p .data/e2e && node ./dist/server/entry.mjs',
    port,
    reuseExistingServer: false,
    env: {
      HOST: '127.0.0.1',
      PORT: String(port),
      DB_URL: 'file:.data/e2e/mich.db',
      SITE_URL: `http://127.0.0.1:${port}`,
      MICH_SITE_LIVE: process.env.MICH_SITE_LIVE ?? 'false',
      MICH_MCP_TOKEN: mcpToken,
    },
  },
})
