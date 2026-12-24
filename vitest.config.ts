import { defineConfig } from 'vitest/config';
import { coursIntegres } from './outils/cours.ts';

export default defineConfig({
  plugins: [coursIntegres('exemples/cours')],
  test: {
    include: ['tests/**/*.test.{ts,tsx}'],
    // Les comparaisons rejouent des centaines de profils à la seconde près.
    testTimeout: 60_000,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['**/*.d.ts'],
      reporter: ['text', 'html', 'json-summary'],
      thresholds: { lines: 100, functions: 100, branches: 100, statements: 100 },
    },
  },
});
