import { defineConfig, devices } from '@playwright/test'

// The smoke test runs against a deployed stack (docker compose up --build).
// Point E2E_BASE_URL at it and supply the seeded admin's password through
// E2E_PASSWORD (defaults match .env.example for a local run).
const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost:8080'

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  retries: 0,
  reporter: [['list']],
  timeout: 60_000,
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
})
