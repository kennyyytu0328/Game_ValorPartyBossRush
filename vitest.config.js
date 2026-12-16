import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.js'],
    // Heavy balance sims run separately: npm run test:balance (vitest.balance.config.js)
    exclude: ['tests/balance/**', 'node_modules/**'],
    setupFiles: ['tests/setup-lang.js'],
    coverage: {
      provider: 'v8',
      include: [
        'src/engine/**/*.js',
        'src/game/**/*.js',
        'src/save/**/*.js',
        'src/data/validate.js',
        'src/i18n/**/*.js',
      ],
      reporter: ['text'],
      thresholds: { lines: 80, functions: 80, branches: 80, statements: 80 },
    },
  },
});
