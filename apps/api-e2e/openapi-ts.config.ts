import { defineConfig } from '@hey-api/openapi-ts';

export default defineConfig({
  input: 'http://localhost:3000/openapi/root.json',
  output: {
    fileName: { suffix: null },
    header: ['/* oxlint-disable */', '// this file is auto-generated'],
    importFileExtension: '.ts',
    indexFile: false,
    path: 'src/generated/api',
  },
  parser: { pagination: { keywords: [] } },
  plugins: [
    { definitions: (name: string) => name.replace(/Output$/, ''), name: '@hey-api/typescript' },
    { name: '@hey-api/client-fetch', throwOnError: false },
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
