import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globalSetup: './tests/global-setup.ts',
    setupFiles: ['./tests/setup-env.ts'],
    testTimeout: 30000,
    hookTimeout: 60000,
    // Test files share the isolated `test` schema; run them sequentially
    // so per-file cleanup cannot race with another file's fixtures.
    fileParallelism: false,
  },
});
