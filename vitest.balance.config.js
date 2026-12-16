import { defineConfig } from 'vitest/config';

// Balance simulations: hundreds of CPU-bound battles. Capped at two workers so the machine stays usable.
// Run after tuning or before merging a balance change, not on every edit.
const BALANCE_WORKERS = 2;

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/balance/**/*.test.js'],
    setupFiles: ['tests/setup-lang.js'],
    maxWorkers: BALANCE_WORKERS,
  },
});
