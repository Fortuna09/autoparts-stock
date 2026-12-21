import { Router } from 'express';
import { z } from 'zod';
import { STAFF_ROLES } from '../../../../shared/domain/auth.js';
import { currentUser, type AuthGuards } from '../../../../shared/infra/http/auth-guards.js';
import { idParamSchema, pageQuerySchema, periodQuerySchema } from '../../../../shared/infra/http/schemas.js';
import type { CancelSaleUseCase } from '../../application/use-cases/cancel-sale.js';
import type { CreateSaleUseCase } from '../../application/use-cases/create-sale.js';
import type { GetSaleUseCase } from '../../application/use-cases/get-sale.js';
import type { ListSalesUseCase } from '../../application/use-cases/list-sales.js';
import { SALE_CHANNELS } from '../../domain/sale.js';

export const saleItemsSchema = z
  .array(
    z.object({
      productId: z.uuid('Produto inválido.'),
      quantity: z.number().int().min(1).max(10_000),
    }),
  )
  .min(1, 'Adicione ao menos um item.')
  .max(100);

export const createSaleSchema = z.object({
  // Obrigatório só para o admin; o vendedor logado vende sempre em seu próprio nome.
  employeeId: z.uuid('Selecione o vendedor.').nullish(),
  customerId: z.uuid('Cliente inválido.').nullish(),
  customerName: z.string().trim().max(120).nullish(),
  items: saleItemsSchema,
});

export const cancelSaleSchema = z.object({
  reason: z.string().trim().min(3, 'Informe o motivo do cancelamento.').max(255),
});

export const listSalesQuerySchema = pageQuerySchema.extend(periodQuerySchema.shape).extend({
  employeeId: z.uuid().optional(),
  status: z.enum(['COMPLETED', 'CANCELLED']).optional(),
  channel: z.enum(SALE_CHANNELS).optional(),
});

export interface SalesRoutesDeps {
  createSale: CreateSaleUseCase;
  listSales: ListSalesUseCase;
  getSale: GetSaleUseCase;
  cancelSale: CancelSaleUseCase;
  guards: AuthGuards;
}

/** Vendas do ponto de vista da EQUIPE da loja (admin e vendedor). Clientes usam /store. */
export function createSalesRouter(deps: SalesRoutesDeps): Router {
  const router = Router();
  router.use(deps.guards.authenticate, deps.guards.authorize(...STAFF_ROLES));

  router.get('/', async (req, res) => {
    const filter = listSalesQuerySchema.parse(req.query);
    res.json(await deps.listSales.execute(filter, currentUser(req)));
  });

  router.get('/:id', async (req, res) => {
    const { id } = idParamSchema.parse(req.params);
    res.json(await deps.getSale.execute(id, currentUser(req)));
  });

  router.post('/', async (req, res) => {
    const input = createSaleSchema.parse(req.body);
    const sale = await deps.createSale.execute({ ...input, actor: currentUser(req) });
    res.status(201).json(sale);
  });

  router.post('/:id/cancel', deps.guards.authorize('ADMIN'), async (req, res) => {
    const { id } = idParamSchema.parse(req.params);
    const { reason } = cancelSaleSchema.parse(req.body);
    res.json(await deps.cancelSale.execute({ saleId: id, reason, userId: currentUser(req).id }));
  });

  return router;
}
