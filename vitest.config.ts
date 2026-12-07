import { defineConfig } from 'vitest/config';

export default defineConfig({
  // JSX automático também nos testes das telas.
  oxc: { jsx: { runtime: 'automatic' } },
  test: {
    include: ['packages/*/test/**/*.test.ts', 'apps/*/test/**/*.test.{ts,tsx}'],
    globalSetup: ['apps/negocio/test/apoio/banco-global.ts'],
    testTimeout: 30_000,
    hookTimeout: 60_000,
    coverage: {
      provider: 'v8',
      include: ['packages/*/src/**/*.{ts,tsx}', 'apps/*/src/**/*.{ts,tsx}'],
      reporter: ['text', 'text-summary', 'lcov'],
      reportsDirectory: 'coverage',
      // Piso de 80% das linhas (NFR9.1, team.md). Não reduzir para uma execução passar.
      thresholds: { lines: 80 },
    },
  },
});
