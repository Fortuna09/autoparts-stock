import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { resolve } from 'node:path';
import { composeApp } from '../../../src/compose-app.js';
import { runMigrations } from '../../../src/shared/infra/database/migrator.js';
import { runSeed, type SeedCredentials } from '../../../src/scripts/seed-runner.js';
import { ApiClient } from './api-client.js';
import { PgliteDatabase } from './pglite-database.js';

export const MIGRATIONS_DIR = resolve(import.meta.dirname, '../../../database/migrations');
export const TEST_TIMEZONE = 'America/Sao_Paulo';

/** Usuários criados pelo seed em cada banco de teste (valores só de teste, banco em memória). */
export const TEST_USERS: SeedCredentials = {
  adminEmail: 'admin@autoparts.test',
  adminPassword: 'TestAdmin123',
  sellerEmail: 'vendedor@autoparts.test',
  sellerPassword: 'TestVendas123',
  customerEmail: 'cliente@autoparts.test',
  customerPassword: 'TestCliente123',
};

export interface TestApp {
  db: PgliteDatabase;
  /** Cliente anônimo (sem cookie). */
  api: ApiClient;
  loginAsAdmin(): Promise<ApiClient>;
  loginAsSeller(): Promise<ApiClient>;
  loginAsCustomer(): Promise<ApiClient>;
  close(): Promise<void>;
}

/**
 * Sobe a API completa (mesma `composeApp` do `main.ts`) sobre um PostgreSQL novo em memória:
 * aplica as migrations, roda o seed e escuta numa porta livre do 127.0.0.1.
 */
export async function startTestApp({ seed = true }: { seed?: boolean } = {}): Promise<TestApp> {
  const db = await PgliteDatabase.create({ timezone: TEST_TIMEZONE });
  await runMigrations(db, MIGRATIONS_DIR, () => undefined);
  if (seed) {
    await runSeed(db, TEST_USERS, () => undefined);
  }

  const app = composeApp(db, {
    corsOrigin: 'http://localhost:4200',
    timezone: TEST_TIMEZONE,
    jwtSecret: 'integration-tests-secret-with-at-least-32-chars',
    jwtExpiresInMinutes: 60,
    allowPublicSignup: true,
    secureCookies: false,
  });

  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address() as AddressInfo;
  const api = new ApiClient(`http://127.0.0.1:${port}/api`);

  return {
    db,
    api,
    loginAsAdmin: () => api.login(TEST_USERS.adminEmail, TEST_USERS.adminPassword),
    loginAsSeller: () => api.login(TEST_USERS.sellerEmail, TEST_USERS.sellerPassword),
    loginAsCustomer: () => api.login(TEST_USERS.customerEmail, TEST_USERS.customerPassword),
    async close() {
      server.closeAllConnections();
      await new Promise<void>((done) => server.close(() => done()));
      await db.close();
    },
  };
}
