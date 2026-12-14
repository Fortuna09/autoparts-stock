import { Router } from 'express';
import { idParamSchema } from '../../../../shared/infra/http/schemas.js';
import type { BrowseCatalogUseCase } from '../../application/use-cases/browse-catalog.js';
import type { ListVehicleModelsUseCase } from '../../application/use-cases/list-vehicle-models.js';
import type { ProductImageUseCase } from '../../application/use-cases/product-image.js';
import { sendImage } from '../../../../shared/infra/http/image-response.js';
import { catalogQuerySchema } from './inventory-schemas.js';

export interface CatalogRoutesDeps {
  browseCatalog: BrowseCatalogUseCase;
  productImage: ProductImageUseCase;
}

/**
 * Catálogo da loja online: PÚBLICO — o visitante navega sem login (é a vitrine da loja).
 * Só expõe o que já é público (preço, disponibilidade, foto; nunca custo nem saldo exato).
 * `?vehicle=gol` filtra as peças do modelo; `?vehicle=generic`, as universais.
 * Comprar continua exigindo login de cliente (/store/orders).
 */
export function createCatalogRouter(deps: CatalogRoutesDeps): Router {
  const router = Router();

  router.get('/', async (req, res) => {
    res.json(await deps.browseCatalog.list(catalogQuerySchema.parse(req.query)));
  });

  router.get('/categories', async (_req, res) => {
    res.json(await deps.browseCatalog.categories());
  });

  router.get('/:id', async (req, res) => {
    const { id } = idParamSchema.parse(req.params);
    res.json(await deps.browseCatalog.get(id));
  });

  // Imagem do produto na vitrine (somente produtos ativos).
  router.get('/:id/image', async (req, res) => {
    const { id } = idParamSchema.parse(req.params);
    sendImage(res, await deps.productImage.get(id, { onlyActive: true }));
  });

  return router;
}

/** Modelos de carro do catálogo (públicos): "escolha seu carro" na loja e no cadastro de produto. */
export function createVehiclesRouter(listVehicles: ListVehicleModelsUseCase): Router {
  const router = Router();
  router.get('/', async (_req, res) => {
    res.json(await listVehicles.execute());
  });
  return router;
}
