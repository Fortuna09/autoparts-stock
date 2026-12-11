import { createApp } from './app.js';
import type { Database } from './shared/infra/database/database.js';
import { PgUnitOfWork } from './shared/infra/database/pg-unit-of-work.js';
import { createAuthGuards } from './shared/infra/http/auth-guards.js';
import { JoseTokenService } from './shared/infra/security/jose-token-service.js';
import { createIdentityModule } from './modules/identity/identity-module.js';
import { SessionUsers } from './modules/identity/application/session-users.js';
import { PgUserRepository } from './modules/identity/infra/persistence/pg-user-repository.js';
import { createInventoryModule } from './modules/inventory/inventory-module.js';
import { createEmployeesModule } from './modules/employees/employees-module.js';
import { createSalesModule } from './modules/sales/sales-module.js';
import { createReportsModule } from './modules/reports/reports-module.js';

export interface AppConfig {
  corsOrigin: string;
  timezone: string;
  jwtSecret: string;
  jwtExpiresInMinutes: number;
  allowPublicSignup: boolean;
  secureCookies: boolean;
  /** Quantos proxies reversos confiar para descobrir o IP do cliente (0 = nenhum). */
  trustProxyHops?: number;
}

/**
 * Composition root: o ÚNICO lugar que conhece todas as implementações concretas dos módulos.
 *
 * Recebe o `Database` pronto em vez de criá-lo: o `main.ts` passa o PostgreSQL de verdade e os
 * testes de integração passam o PGlite. Assim os testes exercitam exatamente a mesma fiação
 * de módulos que roda em produção.
 */
export function composeApp(db: Database, config: AppConfig) {
  const tokens = new JoseTokenService(config.jwtSecret, config.jwtExpiresInMinutes);
  // Cada requisição autenticada confere se o usuário ainda existe e está ativo.
  const sessionUsers = new SessionUsers(new PgUserRepository(db));
  const guards = createAuthGuards(tokens, (userId) => sessionUsers.findActive(userId));

  const identity = createIdentityModule({
    db,
    tokens,
    guards,
    allowPublicSignup: config.allowPublicSignup,
    secureCookies: config.secureCookies,
  });

  const uow = new PgUnitOfWork(db);
  const inventory = createInventoryModule({ db, uow, guards });
  const employees = createEmployeesModule({ db, uow, guards, accounts: identity.sellerAccounts });
  // Vendas recebe as APIs públicas dos outros módulos — nunca os repositórios deles.
  const sales = createSalesModule({
    db,
    uow,
    guards,
    inventory: inventory.facade,
    sellers: employees.sellerDirectory,
    customers: identity.customerDirectory,
  });

  const reports = createReportsModule({ db, guards, timezone: config.timezone });

  return createApp({
    corsOrigin: config.corsOrigin,
    trustProxyHops: config.trustProxyHops,
    modules: [...identity.http, ...inventory.http, ...employees.http, ...sales, ...reports],
  });
}
