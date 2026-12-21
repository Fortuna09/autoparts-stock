import type { HttpModule } from '../../app.js';
import type { UnitOfWork } from '../../shared/application/ports/unit-of-work.js';
import type { Database } from '../../shared/infra/database/database.js';
import type { AuthGuards } from '../../shared/infra/http/auth-guards.js';
import { InventoryFacade } from './application/inventory-facade.js';
import { BrowseCatalogUseCase } from './application/use-cases/browse-catalog.js';
import { CreateProductUseCase } from './application/use-cases/create-product.js';
import { GetProductUseCase } from './application/use-cases/get-product.js';
import { ListProductsUseCase } from './application/use-cases/list-products.js';
import { ListStockMovementsUseCase } from './application/use-cases/list-stock-movements.js';
import { RegisterStockMovementUseCase } from './application/use-cases/register-stock-movement.js';
import { UpdateProductUseCase } from './application/use-cases/update-product.js';
import { PgImageStore } from '../../shared/infra/database/pg-image-store.js';
import { ProductImageUseCase } from './application/use-cases/product-image.js';
import { createCatalogRouter, createVehiclesRouter } from './infra/http/catalog-routes.js';
import { ListVehicleModelsUseCase } from './application/use-cases/list-vehicle-models.js';
import { PgVehicleModelRepository } from './infra/persistence/pg-vehicle-model-repository.js';
import { createProductsRouter } from './infra/http/products-routes.js';
import { catalogDocs, productsDocs, vehiclesDocs } from './infra/http/inventory-docs.js';
import { PgProductRepository } from './infra/persistence/pg-product-repository.js';
import { PgStockMovementRepository } from './infra/persistence/pg-stock-movement-repository.js';

export interface InventoryModuleDeps {
  db: Database;
  uow: UnitOfWork;
  guards: AuthGuards;
}

export interface InventoryModule {
  http: HttpModule[];
  /** API pública consumida pelo módulo de vendas. */
  facade: InventoryFacade;
}

export function createInventoryModule({ db, uow, guards }: InventoryModuleDeps): InventoryModule {
  const products = new PgProductRepository(db);
  const movements = new PgStockMovementRepository(db);
  const productImage = new ProductImageUseCase(products, new PgImageStore(db, 'product_images', 'product_id'));

  const router = createProductsRouter({
    createProduct: new CreateProductUseCase(uow, products, movements),
    updateProduct: new UpdateProductUseCase(products),
    getProduct: new GetProductUseCase(products),
    listProducts: new ListProductsUseCase(products),
    registerStockMovement: new RegisterStockMovementUseCase(uow, products, movements),
    listStockMovements: new ListStockMovementsUseCase(products, movements),
    productImage,
    guards,
  });

  const catalogRouter = createCatalogRouter({
    browseCatalog: new BrowseCatalogUseCase(products),
    productImage,
  });

  return {
    http: [
      { basePath: '/products', router, docs: productsDocs },
      { basePath: '/store/products', router: catalogRouter, docs: catalogDocs },
      {
        basePath: '/store/vehicles',
        docs: vehiclesDocs,
        router: createVehiclesRouter(new ListVehicleModelsUseCase(new PgVehicleModelRepository(db))),
      },
    ],
    facade: new InventoryFacade(products, movements),
  };
}
