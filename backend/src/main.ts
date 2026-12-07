import { loadEnv } from './config/env.js';
import { createApp } from './app.js';
import { PgDatabase } from './shared/infra/database/database.js';
import { createAuthGuards } from './shared/infra/http/auth-guards.js';
import { JoseTokenService } from './shared/infra/security/jose-token-service.js';
import { PgUnitOfWork } from './shared/infra/database/pg-unit-of-work.js';
import { createIdentityModule } from './modules/identity/identity-module.js';
import { createInventoryModule } from './modules/inventory/inventory-module.js';
import { createEmployeesModule } from './modules/employees/employees-module.js';
import { createSalesModule } from './modules/sales/sales-module.js';
import { createReportsModule } from './modules/reports/reports-module.js';

/**
 * Composition root: o ÚNICO lugar que conhece todas as implementações concretas.
 * Aqui instanciamos infraestrutura e injetamos nos módulos.
 */
async function bootstrap() {
  const env = loadEnv();

  const db = new PgDatabase({
    connectionString: env.DATABASE_URL,
    maxConnections: env.DB_POOL_MAX,
    timezone: env.APP_TIMEZONE,
  });
  await db.ping();

  const tokens = new JoseTokenService(env.JWT_SECRET, env.JWT_EXPIRES_IN_MINUTES);
  const guards = createAuthGuards(tokens);

  const identity = createIdentityModule({
    db,
    tokens,
    guards,
    allowPublicSignup: env.ALLOW_PUBLIC_SIGNUP,
    secureCookies: env.NODE_ENV === 'production',
  });

  const uow = new PgUnitOfWork(db);
  const inventory = createInventoryModule({ db, uow, guards });
  const employees = createEmployeesModule({ db, guards });
  // Vendas recebe as APIs públicas dos outros módulos — nunca os repositórios deles.
  const sales = createSalesModule({
    db,
    uow,
    guards,
    inventory: inventory.facade,
    sellers: employees.sellerDirectory,
  });

  const reports = createReportsModule({ db, guards, timezone: env.APP_TIMEZONE });

  const app = createApp({
    corsOrigin: env.CORS_ORIGIN,
    modules: [...identity, ...inventory.http, ...employees.http, ...sales, ...reports],
  });

  const server = app.listen(env.PORT, () => {
    console.log(`API rodando em http://localhost:${env.PORT}/api`);
  });

  const shutdown = (signal: string) => {
    console.log(`${signal} recebido, encerrando...`);
    server.close(() => {
      db.close().finally(() => process.exit(0));
    });
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

bootstrap().catch((error: unknown) => {
  console.error('Falha ao iniciar a API', error);
  process.exit(1);
});
