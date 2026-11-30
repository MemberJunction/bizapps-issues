import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const here = dirname(fileURLToPath(import.meta.url));
const localEntitiesDist = resolve(here, '../Entities/dist/index.js');
const localEntitiesSrc = resolve(here, '../Entities/src/index.ts');

export default defineConfig({
  resolve: {
    alias: [
      {
        find: /^@mj-biz-apps\/issues-entities$/,
        replacement: existsSync(localEntitiesDist) ? localEntitiesDist : localEntitiesSrc,
      },
    ],
  },
  test: {
    environment: 'node',
    include: ['src/**/__tests__/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/services/**/*.ts'],
    },
  },
});
