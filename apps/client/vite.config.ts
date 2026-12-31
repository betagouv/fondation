import { resolve } from 'node:path';

import formatjs from '@formatjs/unplugin/vite';
import { sentryVitePlugin } from '@sentry/vite-plugin';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

import pkg from './package.json' with { type: 'json' };

process.env.VITE_FAVICON = process.env.VITE_DEPLOY_ENV === 'production' ? 'favicon' : 'favicon.staging';

export default defineConfig({
  build: {
    commonjsOptions: {
      include: [/node_modules/],
    },

    sourcemap: true,
  },
  // react-dsfr update-icons (predev / prestorybook hook) deletes node_modules/.vite:
  // keep the dev server cache out of its reach so launching storybook does not
  // corrupt a running dev server (predev clears this cache instead)
  cacheDir: 'node_modules/.vite-app',
  css: { lightningcss: { errorRecovery: true } },
  optimizeDeps: {
    // paged.js is only served as a file to the document preview: pre-bundled, its ?url import
    // would yield the bundled module instead of an address
    exclude: ['pagedjs'],
    // TipTap is only reached through lazy routes: pre-bundling it avoids a mid-session
    // re-optimization (504 "Outdated Optimize Dep" on navigation). @tiptap/pm is
    // excluded because it only has subpath exports
    include: Object.keys(pkg.dependencies).filter(
      (dep) => dep.startsWith('@tiptap/') && dep !== '@tiptap/pm',
    ),
  },
  plugins: [
    react(),
    tailwindcss(),
    sentryVitePlugin({
      disable: !process.env.CI,
      org: 'betagouv',
      project: 'fondation-client',
      release: {
        inject: true,
        name: [`fondation-client`, process.env.VITE_TAGGED_VERSION].filter((x) => !!x?.trim()).join('@'),
      },
      sourcemaps: {
        disable: !process.env.CI,
        filesToDeleteAfterUpload: ['./**/*.map', './dist/**/*.d.ts'],
      },
      url: 'https://sentry.incubateur.net/',
    }),
    formatjs({ ast: true }),
  ],
  resolve: {
    alias: {
      '@': resolve(import.meta.dirname, 'src'),
      '@api': resolve(import.meta.dirname, 'src/generated/api'),
      '@queries': resolve(import.meta.dirname, 'src/queries'),
      // pagedjs only exports its entry point: the browser bundle has to be reached by its path
      'pagedjs/dist': resolve(import.meta.dirname, 'node_modules/pagedjs/dist'),
    },
  },
  server: {
    proxy: {
      '/api': {
        changeOrigin: true,
        target: 'http://localhost:3000',
      },
    },
  },
});
