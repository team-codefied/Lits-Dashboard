import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: {
    globalSetup: ['tests/global-setup.ts'],
    include: ['tests/**/*.test.ts'],
    env: { NODE_ENV: 'test', DATABASE_URL: 'postgresql://lits:lits@localhost:5433/lits_test', EMAIL_PROVIDER: 'console' },
    fileParallelism: false,
    testTimeout: 30000,
    hookTimeout: 120000,
  },
});
