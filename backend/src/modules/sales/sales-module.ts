import type { HttpModule } from '../../app.js';
import type { UnitOfWork } from '../../shared/application/ports/unit-of-work.js';
import type { Database } from '../../shared/infra/database/database.js';
import type { AuthGuards } from '../../shared/infra/http/auth-guards.js';
import type { CustomerGateway, InventoryGateway, SellerGateway } from './application/ports/gateways.js';
import { CancelSaleUseCase } from './application/use-cases/cancel-sale.js';
import { CreateSaleUseCase } from './application/use-cases/create-sale.js';
import { CustomerOrdersUseCase } from './application/use-cases/customer-orders.js';
import { GetSaleUseCase } from './application/use-cases/get-sale.js';
import { ListSalesUseCase } from './application/use-cases/list-sales.js';
import { PlaceOnlineOrderUseCase } from './application/use-cases/place-online-order.js';
import { salesDocs, storeOrdersDocs } from './infra/http/sales-docs.js';
import { createSalesRouter } from './infra/http/sales-routes.js';
import { createStoreOrdersRouter } from './infra/http/store-orders-routes.js';
import { PgSaleRepository } from './infra/persistence/pg-sale-repository.js';

export interface SalesModuleDeps {
  db: Database;
  uow: UnitOfWork;
  guards: AuthGuards;
  inventory: InventoryGateway;
  sellers: SellerGateway;
  customers: CustomerGateway;
}

export function createSalesModule({ db, uow, guards, inventory, sellers, customers }: SalesModuleDeps): HttpModule[] {
  const sales = new PgSaleRepository(db);

  const salesRouter = createSalesRouter({
    createSale: new CreateSaleUseCase(uow, sales, inventory, sellers, customers),
    listSales: new ListSalesUseCase(sales, sellers),
    getSale: new GetSaleUseCase(sales, sellers),
    cancelSale: new CancelSaleUseCase(uow, sales, inventory),
    guards,
  });

  const storeOrdersRouter = createStoreOrdersRouter({
    placeOnlineOrder: new PlaceOnlineOrderUseCase(uow, sales, inventory, customers),
    customerOrders: new CustomerOrdersUseCase(sales),
    guards,
  });

  return [
    { basePath: '/sales', router: salesRouter, docs: salesDocs },
    { basePath: '/store/orders', router: storeOrdersRouter, docs: storeOrdersDocs },
  ];
}
