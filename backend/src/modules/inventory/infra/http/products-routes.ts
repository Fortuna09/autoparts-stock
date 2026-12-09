import { Router } from 'express';
import { STAFF_ROLES } from '../../../../shared/domain/auth.js';
import { currentUser, type AuthGuards } from '../../../../shared/infra/http/auth-guards.js';
import { idParamSchema, pageQuerySchema } from '../../../../shared/infra/http/schemas.js';
import type { CreateProductUseCase } from '../../application/use-cases/create-product.js';
import type { GetProductUseCase } from '../../application/use-cases/get-product.js';
import type { ListProductsUseCase } from '../../application/use-cases/list-products.js';
import type { ListStockMovementsUseCase } from '../../application/use-cases/list-stock-movements.js';
import type { RegisterStockMovementUseCase } from '../../application/use-cases/register-stock-movement.js';
import type { UpdateProductUseCase } from '../../application/use-cases/update-product.js';
import { PRODUCT_IMAGE_MAX_BYTES, type ProductImageUseCase } from '../../application/use-cases/product-image.js';
import { rawImageBody, sendImage, uploadedBytes } from '../../../../shared/infra/http/image-response.js';
import {
  createProductSchema,
  listProductsQuerySchema,
  stockMovementSchema,
  updateProductSchema,
} from './inventory-schemas.js';

export interface ProductsRoutesDeps {
  createProduct: CreateProductUseCase;
  updateProduct: UpdateProductUseCase;
  getProduct: GetProductUseCase;
  listProducts: ListProductsUseCase;
  registerStockMovement: RegisterStockMovementUseCase;
  listStockMovements: ListStockMovementsUseCase;
  productImage: ProductImageUseCase;
  guards: AuthGuards;
}

export function createProductsRouter(deps: ProductsRoutesDeps): Router {
  const router = Router();
  const { authenticate, authorize } = deps.guards;
  const adminOnly = authorize('ADMIN');

  // Gestão de estoque é da equipe da loja. Clientes navegam pelo catálogo em /store/products.
  router.use(authenticate, authorize(...STAFF_ROLES));

  // ---------- Imagem do produto ----------
  router.get('/:id/image', async (req, res) => {
    const { id } = idParamSchema.parse(req.params);
    sendImage(res, await deps.productImage.get(id, { onlyActive: false }));
  });

  // Binário puro (Content-Type: image/png|jpeg|webp), até 2 MB.
  router.put('/:id/image', adminOnly, rawImageBody(PRODUCT_IMAGE_MAX_BYTES), async (req, res) => {
    const { id } = idParamSchema.parse(req.params);
    res.json(await deps.productImage.upload(id, req.get('content-type') ?? '', uploadedBytes(req.body)));
  });

  router.delete('/:id/image', adminOnly, async (req, res) => {
    const { id } = idParamSchema.parse(req.params);
    res.json(await deps.productImage.remove(id));
  });

  // Leitura: admin e vendedor (o vendedor precisa consultar o estoque).
  router.get('/', async (req, res) => {
    const filter = listProductsQuerySchema.parse(req.query);
    const includeCost = currentUser(req).role === 'ADMIN';
    res.json(await deps.listProducts.execute(filter, { includeCost }));
  });

  router.get('/categories', async (_req, res) => {
    res.json(await deps.listProducts.listCategories());
  });

  router.get('/:id', async (req, res) => {
    const { id } = idParamSchema.parse(req.params);
    const includeCost = currentUser(req).role === 'ADMIN';
    res.json(await deps.getProduct.execute(id, { includeCost }));
  });

  // Escrita: somente administradores.
  router.post('/', adminOnly, async (req, res) => {
    const input = createProductSchema.parse(req.body);
    const product = await deps.createProduct.execute({ ...input, userId: currentUser(req).id });
    res.status(201).json(product);
  });

  router.put('/:id', adminOnly, async (req, res) => {
    const { id } = idParamSchema.parse(req.params);
    res.json(await deps.updateProduct.execute(id, updateProductSchema.parse(req.body)));
  });

  // Movimentações manuais de estoque (entrada de mercadoria, perda, avaria...).
  router.get('/:id/stock-movements', adminOnly, async (req, res) => {
    const { id } = idParamSchema.parse(req.params);
    res.json(await deps.listStockMovements.execute(id, pageQuerySchema.parse(req.query)));
  });

  router.post('/:id/stock-movements', adminOnly, async (req, res) => {
    const { id } = idParamSchema.parse(req.params);
    const input = stockMovementSchema.parse(req.body);
    const result = await deps.registerStockMovement.execute({
      ...input,
      productId: id,
      userId: currentUser(req).id,
    });
    res.status(201).json(result);
  });

  return router;
}
