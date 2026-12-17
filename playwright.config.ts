import { defineConfig, devices } from '@playwright/test'
import { loadEnv } from 'vite'

const PORT = 4173
const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]']

// Read like in vite.config.ts, whose preview server proxies `/api` to this target.
const target =
  loadEnv('production', process.cwd(), '').API_PROXY_TARGET ||
  'http://localhost:8080'

if (!URL.canParse(target) || !LOCAL_HOSTS.includes(new URL(target).hostname)) {
  throw new Error(
    `The E2E tests only run against a local backend. API_PROXY_TARGET is ${target}, but its host must be one of ${LOCAL_HOSTS.join(', ')}.`,
  )
}

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.spec.ts',
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `npm run build && npm run preview -- --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    env: { API_PROXY_TARGET: target },
    // A preview server started by hand could use another target.
    reuseExistingServer: false,
    timeout: 120_000,
  },
})
