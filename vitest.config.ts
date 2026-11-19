import { defineConfig } from 'vitest/config';

/**
 * The unit test suite.
 *
 * The repository had NO tests at all, so every change was a gamble: a
 * regression in the accounting engine or in the ZATCA signer would only
 * have shown up in front of a customer. The gates under scripts/ prove
 * the boundaries; this suite proves the behaviour.
 */
export default defineConfig({
  test: {
    environment: 'node',
    include: [
      'src/**/__tests__/**/*.test.ts',
      'src/**/__tests__/**/*.test.tsx',
      'src/**/*.test.ts',
      'tests/**/*.test.ts',
    ],
    exclude: ['node_modules/**', 'dist/**', 'private-vault/**'],
    reporters: 'default',
    // The suite must never hang a pipeline: a test that waits forever is a
    // failing test, not a slow one.
    testTimeout: 20000,
    hookTimeout: 20000,
  },
});
