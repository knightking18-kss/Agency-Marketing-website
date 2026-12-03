import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['test/**/*.test.ts'],
    globals: false,
    // isolate env for tests
    env: { NODE_ENV: 'test', DB_DRIVER: 'sqlite', SQLITE_PATH: ':memory:', MAIL_TRANSPORT: 'log', LOG_LEVEL: 'error' },
    testTimeout: 20_000,
  },
});
