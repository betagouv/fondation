import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    env: { TZ: 'Etc/UTC' },
    environment: 'node',
    fileParallelism: false,
    globals: true,
    globalSetup: ['./vitest.globalSetup.ts'],
    hookTimeout: 30_000,
    include: ['src/specs/*.e2e-spec.ts'],
    setupFiles: [],
    slowTestThreshold: 2_000,
    // each LOLFI import resynchronises every session the run created: 30 s keep a loaded machine from failing the
    // files that run late, while the reporter still flags a test past 2 s
    testTimeout: 30_000,
  },
});
