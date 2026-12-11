import { defineConfig } from 'vitest/config';
import { resolve } from 'node:path';

const root = import.meta.dirname;

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    testTimeout: 10000,
    hookTimeout: 10000,
  },
  resolve: {
    alias: {
      '@': resolve(root, 'src'),
      // The real `vscode` module only exists inside the extension host. The
      // tests run against a hand-written mock instead.
      vscode: resolve(root, 'tests/mocks/vscode.ts'),
    },
  },
});
