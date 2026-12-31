import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  forbidOnly: !!process.env.CI,
  fullyParallel: true,
  reporter: process.env.CI ? [['list'], ['github']] : 'html',
  retries: process.env.CI ? 2 : 0,
  testDir: './tests',
  timeout: 30_000,
  // the LOLFI imports take turns: past four workers, the tests mostly wait for theirs
  workers: process.env.CI ? 2 : 4,

  use: {
    baseURL: 'http://localhost:5173',
    trace: 'retain-on-first-failure',
  },

  projects: [
    { name: 'setup', testDir: './tests/e2e', testMatch: /.*\.setup\.ts$/ },
    {
      dependencies: ['setup'],
      name: 'chromium',
      testDir: './tests/e2e',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { height: 1000, width: 1280 },
      },
    },
  ],

  webServer: [
    {
      command: 'pnpm run --filter api start:e2e',
      env: { PORT: '3000', ...process.env },
      name: 'backend',
      reuseExistingServer: !process.env.CI,
      url: 'http://localhost:3000/_health',
    },
    {
      command: 'pnpm run --filter client dev',
      reuseExistingServer: !process.env.CI,
      url: 'http://localhost:5173',
    },
  ],
});
