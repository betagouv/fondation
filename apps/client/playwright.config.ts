import { defineConfig, devices } from '@playwright/test';

/** See https://playwright.dev/docs/test-configuration. */
export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  // the LOLFI imports take turns: past four workers, the tests mostly wait for theirs
  workers: process.env.CI ? 2 : 4,
  reporter: process.env.CI ? [['list'], ['github']] : 'html',
  timeout: 30_000,

  use: {
    baseURL: 'http://localhost:5173',
    trace: 'retain-on-first-failure',
  },

  projects: [
    { name: 'setup', testDir: './tests/e2e', testMatch: /.*\.setup\.ts$/ },
    {
      name: 'chromium',
      testDir: './tests/e2e',
      dependencies: ['setup'],
      use: {
        ...devices['Desktop Chrome'],
        viewport: { height: 1000, width: 1280 },
      },
    },
  ],

  webServer: [
    {
      name: 'backend',
      env: { PORT: '3000', ...process.env },
      command: 'pnpm run --filter api start:e2e',
      url: 'http://localhost:3000/_health',
      reuseExistingServer: !process.env.CI,
    },
    {
      command: 'pnpm run --filter client dev',
      url: 'http://localhost:5173',
      reuseExistingServer: !process.env.CI,
    },
  ],
});
