// Browser tests: `npm run test:e2e`. They start their own database, server and website.
import { defineConfig } from '@playwright/test'
import { API, BACKEND_ENV, DB_PORT, SITE } from './e2e/env.js'

const python = process.platform === 'win32' ? '.venv\\Scripts\\python.exe' : '.venv/bin/python'

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.spec.js',
  fullyParallel: false,
  workers: 1,
  timeout: 90_000,
  reporter: [['list']],
  outputDir: './test-results',
  use: { baseURL: SITE, channel: 'chrome', locale: 'en-GB', timezoneId: 'Europe/London', trace: 'retain-on-failure' },
  webServer: [
    { command: 'node e2e/test-db.mjs', port: DB_PORT, reuseExistingServer: true, timeout: 180_000 },
    { command: `${python} -m uvicorn app.main:app --port 8001`, cwd: '../backend', env: BACKEND_ENV, url: `${API}/health`, reuseExistingServer: true, timeout: 120_000 },
    { command: 'npx vite --port 5174 --strictPort', env: { VITE_API_URL: API }, url: SITE, reuseExistingServer: true, timeout: 120_000 },
  ],
  globalSetup: './e2e/seed.js',
})
