import { Router } from 'express';
import { z } from 'zod';
import { currentUser, type AuthGuards } from '../../../../shared/infra/http/auth-guards.js';
import { idParamSchema, pageQuerySchema } from '../../../../shared/infra/http/schemas.js';
import type { CustomerOrdersUseCase } from '../../application/use-cases/customer-orders.js';
import type { PlaceOnlineOrderUseCase } from '../../application/use-cases/place-online-order.js';
import { saleItemsSchema } from './sales-routes.js';

export const placeOrderSchema = z.object({ items: saleItemsSchema });
export const placeOrderHeadersSchema = z.object({
  'idempotency-key': z
    .uuid('Idempotency-Key deve ser um UUID.')
    .optional()
    .describe('UUID da tentativa de compra. Repetir a chave devolve o mesmo pedido, sem comprar de novo.'),
});

export interface StoreOrdersRoutesDeps {
  placeOnlineOrder: PlaceOnlineOrderUseCase;
  customerOrders: CustomerOrdersUseCase;
  guards: AuthGuards;
}

/** Pedidos da loja online — exclusivos do perfil CLIENTE, sempre sobre a própria conta. */
export function createStoreOrdersRouter(deps: StoreOrdersRoutesDeps): Router {
  const router = Router();
  router.use(deps.guards.authenticate, deps.guards.authorize('CUSTOMER'));

  router.get('/', async (req, res) => {
    res.json(await deps.customerOrders.list(currentUser(req).id, pageQuerySchema.parse(req.query)));
  });

  // Declarada antes de "/:id" para "summary" não ser lido como id.
  router.get('/summary', async (req, res) => {
    res.json(await deps.customerOrders.summary(currentUser(req).id));
  });

  router.get('/:id', async (req, res) => {
    const { id } = idParamSchema.parse(req.params);
    res.json(await deps.customerOrders.get(currentUser(req).id, id));
  });

  router.post('/', async (req, res) => {
    const { items } = placeOrderSchema.parse(req.body);
    const { 'idempotency-key': idempotencyKey } = placeOrderHeadersSchema.parse(req.headers);
    const order = await deps.placeOnlineOrder.execute({ customerId: currentUser(req).id, items, idempotencyKey });
    res.status(201).json(order);
  });

  return router;
}
