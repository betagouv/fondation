import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    env: { TZ: 'Etc/UTC' },
    fileParallelism: false,
    // each LOLFI import resynchronises every session the run created: 30 s keep a loaded machine from failing the
    // files that run late, while the reporter still flags a test past 2 s
    testTimeout: 30_000,
    hookTimeout: 30_000,
    slowTestThreshold: 2_000,
    globalSetup: ['./vitest.globalSetup.ts'],
    setupFiles: [],
    include: ['src/specs/*.e2e-spec.ts'],
  },
});
