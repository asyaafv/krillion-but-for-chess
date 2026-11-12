import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests against the real production build (`vite preview`), on an iPhone-sized
 * Safari (WebKit) and desktop Chrome. Puzzle files are mocked per test (tests/e2e/fixtures.ts),
 * so results don't depend on which real puzzle is scheduled for the day.
 */
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://localhost:4173',
    trace: 'retain-on-failure',
    // Mocked puzzle routes must not be bypassed by the service worker's cache.
    serviceWorkers: 'block',
  },
  projects: [
    { name: 'iphone', use: { ...devices['iPhone 13'] } },
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
  ],
  webServer: {
    command: 'npm run build && npm run preview -- --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
