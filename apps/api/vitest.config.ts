import { defineConfig } from 'vitest/config';

export default defineConfig({
  oxc: { decorator: { emitDecoratorMetadata: true, legacy: true } },
  test: {
    coverage: {
      exclude: [
        'src/**/*.d.ts',
        'src/**/*.{spec,e2e-spec}.ts',
        'src/generated/**',
        'src/main.e2e.ts',
        'src/main.ts',
      ],
      include: ['src/**/*.ts'],
      reportsDirectory: './coverage',
    },
    env: { TZ: 'Etc/UTC' },
    environment: 'node',
    globals: true,
    include: ['src/**/*.spec.ts'],
    name: 'api',
  },
});
