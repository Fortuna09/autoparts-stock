import { startTestApp } from './integration/support/test-app.js';

/**
 * API para os testes de navegador (pasta /e2e): banco novo com o seed, descartado ao encerrar.
 * Usa o PGlite ou, com TEST_DATABASE_URL, um PostgreSQL de verdade.
 */
const port = Number(process.env.PORT ?? 3334);
const app = await startTestApp({ port });
console.log(`API de teste em http://127.0.0.1:${port}/api`);

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => void app.close().finally(() => process.exit(0)));
}
