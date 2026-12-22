import { defineConfig, devices } from "@playwright/test"

/**
 * Dedicated Playwright config for PWA installability tests.
 *
 * Unlike the main e2e suite, these tests require:
 *   - A production Next.js build (next-pwa is disabled in dev mode).
 *   - A separate port so it doesn't collide with `pnpm dev` on :3000.
 *   - No signed-in fixture (these tests only inspect manifest / SW / install
 *     event, which are public-origin concerns).
 *
 * Run:  pnpm test:pwa
 */

const PORT = Number(process.env.PWA_TEST_PORT ?? 3100)

export default defineConfig({
  testDir: "./e2e-pwa",
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: "list",
  timeout: 60_000,
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `pnpm build && pnpm next start -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 300_000,
    env: {
      ...process.env,
      NODE_ENV: "production",
    },
  },
})
