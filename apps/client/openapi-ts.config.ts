import { fileURLToPath } from 'node:url';

import { defineConfig } from '@hey-api/openapi-ts';

export default defineConfig({
  input: 'http://localhost:3000/openapi/root.json',
  output: {
    fileName: { suffix: null },
    header: [
      `/* oxlint-disable */`,
      `// this file is auto-generated`,
      '//',
      `// Licensed under the Apache License, Version 2.0`,
      '//',
    ],
    importFileExtension: '.ts',
    indexFile: false,
    path: 'src/generated/api',
  },
  parser: {
    pagination: { keywords: [] },
  },
  plugins: [
    {
      definitions: (name: string) => name.replace(/Output$/, ''),
      name: '@hey-api/typescript',
    },
    {
      name: '@hey-api/client-fetch',
      runtimeConfigPath: fileURLToPath(import.meta.resolve('./src/utils/http.config.ts')),
      throwOnError: false,
    },
    {
      name: '@hey-api/sdk',
      operations: {
        containerName: { casing: 'camelCase' },
        strategy: 'byTags',
      },
      transformer: false,
    },
  ],
});
