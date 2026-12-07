import type { HttpModule } from '../../app.js';
import type { UnitOfWork } from '../../shared/application/ports/unit-of-work.js';
import type { Database } from '../../shared/infra/database/database.js';
import type { AuthGuards } from '../../shared/infra/http/auth-guards.js';
import type { InventoryGateway, SellerGateway } from './application/ports/gateways.js';
import { CancelSaleUseCase } from './application/use-cases/cancel-sale.js';
import { CreateSaleUseCase } from './application/use-cases/create-sale.js';
import { GetSaleUseCase } from './application/use-cases/get-sale.js';
import { ListSalesUseCase } from './application/use-cases/list-sales.js';
import { createSalesRouter } from './infra/http/sales-routes.js';
import { PgSaleRepository } from './infra/persistence/pg-sale-repository.js';

export interface SalesModuleDeps {
  db: Database;
  uow: UnitOfWork;
  guards: AuthGuards;
  inventory: InventoryGateway;
  sellers: SellerGateway;
}

export function createSalesModule({ db, uow, guards, inventory, sellers }: SalesModuleDeps): HttpModule[] {
  const sales = new PgSaleRepository(db);

  const router = createSalesRouter({
    createSale: new CreateSaleUseCase(uow, sales, inventory, sellers),
    listSales: new ListSalesUseCase(sales),
    getSale: new GetSaleUseCase(sales),
    cancelSale: new CancelSaleUseCase(uow, sales, inventory),
    guards,
  });

  return [{ basePath: '/sales', router }];
}
