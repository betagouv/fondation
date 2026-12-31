import { defineConfig, mergeConfig } from 'vitest/config';

import viteConfig from './vite.config';

export default mergeConfig(
  viteConfig,
  defineConfig({
    // Without this override vitest inherits the dev server cacheDir and two Vite
    // processes sharing a cache corrupt each other's optimized deps
    cacheDir: 'node_modules/.vitest',
    test: {
      coverage: {
        exclude: [
          'src/**/*.d.ts',
          'src/**/*.stories.tsx',
          'src/**/*.{test,spec}.{ts,tsx}',
          'src/generated/**',
          'src/instrument.ts',
          'src/main.tsx',
          'src/test-utils/**',
        ],
        include: ['src/**/*.{ts,tsx}'],
        reportsDirectory: './coverage',
      },
      css: false,
      // Pins the suite to one zone, as the api does: without it TZ is unset, so a spec restoring
      // it writes the string "undefined" and leaves the rest of the worker in a broken zone
      env: { TZ: 'Etc/UTC' },
      environment: 'jsdom',
      globals: true,
      include: ['src/**/*.{test,spec}.{ts,tsx}'],
      setupFiles: ['./vitest.setup.ts'],
    },
  }),
);
