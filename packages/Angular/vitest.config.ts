import { defineConfig } from 'vitest/config';
import angular from '@analogjs/vite-plugin-angular';
import { fileURLToPath } from 'node:url';

const specTsconfigPath = fileURLToPath(new URL('./tsconfig.spec.json', import.meta.url));
const setupPath = fileURLToPath(new URL('./vitest.setup.ts', import.meta.url));

export default defineConfig({
  plugins: [
    angular({
      jit: false,
      tsconfig: specTsconfigPath,
    }),
  ],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: [setupPath],
    testTimeout: 30000,
    hookTimeout: 30000,
    restoreMocks: true,
    pool: 'forks',
    maxWorkers: 2,
    minWorkers: 1,
    include: ['src/**/*.spec.ts', 'src/**/*.test.ts'],
    exclude: ['**/node_modules/**', '**/dist/**', '**/generated/**'],
  },
});
