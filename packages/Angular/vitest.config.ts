import { defineConfig } from 'vitest/config';
import angular from '@analogjs/vite-plugin-angular';
import { fileURLToPath } from 'node:url';

const setupFile = fileURLToPath(new URL('./vitest.dom.setup.ts', import.meta.url));

export default defineConfig({
  plugins: [angular({ jit: false, tsconfig: './tsconfig.spec.json' })],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: [setupFile],
    include: ['src/**/*.spec.ts', 'src/**/*.test.ts'],
    exclude: ['**/node_modules/**', '**/dist/**'],
    restoreMocks: true,
    testTimeout: 30000,
    hookTimeout: 30000,
    pool: 'forks',
  },
});
