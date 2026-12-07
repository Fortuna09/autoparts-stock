import { Router } from 'express';
import { z } from 'zod';
import { currentUser, type AuthGuards } from '../../../../shared/infra/http/auth-guards.js';
import { idParamSchema, pageQuerySchema, periodQuerySchema } from '../../../../shared/infra/http/schemas.js';
import type { CreateSaleUseCase } from '../../application/use-cases/create-sale.js';
import type { GetSaleUseCase } from '../../application/use-cases/get-sale.js';
import type { ListSalesUseCase } from '../../application/use-cases/list-sales.js';

const createSaleSchema = z.object({
  employeeId: z.uuid('Selecione o vendedor.'),
  customerName: z.string().trim().max(120).nullish(),
  items: z
    .array(
      z.object({
        productId: z.uuid('Produto inválido.'),
        quantity: z.number().int().min(1).max(10_000),
      }),
    )
    .min(1, 'Adicione ao menos um item.')
    .max(100),
});

const listSalesQuerySchema = pageQuerySchema.extend(periodQuerySchema.shape).extend({
  employeeId: z.uuid().optional(),
  status: z.enum(['COMPLETED', 'CANCELLED']).optional(),
});

export interface SalesRoutesDeps {
  createSale: CreateSaleUseCase;
  listSales: ListSalesUseCase;
  getSale: GetSaleUseCase;
  guards: AuthGuards;
}

export function createSalesRouter(deps: SalesRoutesDeps): Router {
  const router = Router();
  router.use(deps.guards.authenticate);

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
    const sale = await deps.createSale.execute({ ...input, userId: currentUser(req).id });
    res.status(201).json(sale);
  });

  return router;
}
