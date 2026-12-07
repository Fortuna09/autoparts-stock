import { defineConfig } from 'vitest/config';

/**
 * Testes de integração: API HTTP completa + PostgreSQL real em memória (PGlite).
 * Ficam separados dos unitários (`npm test`) porque cada arquivo sobe um banco e roda o seed.
 */
export default defineConfig({
  test: {
    include: ['test/integration/**/*.int.spec.ts'],
    environment: 'node',
    // Subir o Postgres em WASM + migrations + seed leva alguns segundos por arquivo.
    hookTimeout: 60_000,
    testTimeout: 20_000,
  },
});
