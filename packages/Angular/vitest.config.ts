import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

const setupPath = fileURLToPath(new URL('./vitest.setup.ts', import.meta.url));

export default defineConfig({
  resolve: {
    dedupe: [
      '@angular/core',
      '@angular/common',
      '@angular/compiler',
      '@angular/forms',
      '@angular/platform-browser',
      '@angular/platform-browser-dynamic',
      '@memberjunction/core',
      '@memberjunction/global',
      '@memberjunction/ui-primitives-core',
      'rxjs',
    ],
  },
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
    server: {
      deps: {
        inline: [/@memberjunction\/ng-/, /@memberjunction\/ui-primitives-core/, /@angular\//],
      },
    },
  },
});
