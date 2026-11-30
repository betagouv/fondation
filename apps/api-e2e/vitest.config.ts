import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    env: { TZ: 'Etc/UTC' },
    fileParallelism: false,
    // a test takes 0.5 s on an idle machine, its fixtures included (1 s at most on 2026-11-30): 20 s keep a loaded
    // machine from failing it, while the reporter still flags past 2 s the test that became slow
    testTimeout: 20_000,
    hookTimeout: 20_000,
    slowTestThreshold: 2_000,
    globalSetup: ['./vitest.globalSetup.ts'],
    setupFiles: [],
    include: ['src/specs/*.e2e-spec.ts'],
  },
});
