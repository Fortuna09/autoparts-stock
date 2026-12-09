import { Router } from 'express';
import { z } from 'zod';
import type { AuthGuards } from '../../../../shared/infra/http/auth-guards.js';
import { idParamSchema, pageQuerySchema } from '../../../../shared/infra/http/schemas.js';
import type { BrowseCatalogUseCase } from '../../application/use-cases/browse-catalog.js';
import type { ProductImageUseCase } from '../../application/use-cases/product-image.js';
import { sendImage } from '../../../../shared/infra/http/image-response.js';

const catalogQuerySchema = pageQuerySchema.extend({
  search: z.string().trim().max(100).optional(),
  category: z.string().trim().max(80).optional(),
});

export interface CatalogRoutesDeps {
  browseCatalog: BrowseCatalogUseCase;
  productImage: ProductImageUseCase;
  guards: AuthGuards;
}

/** Catálogo da loja online: qualquer usuário logado pode navegar (a compra é só do cliente). */
export function createCatalogRouter(deps: CatalogRoutesDeps): Router {
  const router = Router();
  router.use(deps.guards.authenticate);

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
