import { Router } from 'express';
import type { AuthGuards } from '../../../../shared/infra/http/auth-guards.js';
import type { ListUsersUseCase } from '../../application/use-cases/list-users.js';
import type { RegisterCustomerAtCounterUseCase } from '../../application/use-cases/register-customer-at-counter.js';
import { createCustomerSchema, listCustomersQuerySchema } from './identity-schemas.js';

export interface CustomersRoutesDeps {
  listUsers: ListUsersUseCase;
  registerCustomerAtCounter: RegisterCustomerAtCounterUseCase;
  guards: AuthGuards;
}

/**
 * Clientes vistos pelo balcão: a equipe (admin e vendedor) busca a conta de um cliente para
 * vincular à venda ou cria a conta na hora, com senha temporária.
 */
export function createCustomersRouter(deps: CustomersRoutesDeps): Router {
  const router = Router();
  router.use(deps.guards.authenticate, deps.guards.authorize('ADMIN', 'SELLER'));

  router.get('/', async (req, res) => {
    const filter = listCustomersQuerySchema.parse(req.query);
    res.json(await deps.listUsers.execute({ ...filter, role: 'CUSTOMER' }));
  });

  router.post('/', async (req, res) => {
    const result = await deps.registerCustomerAtCounter.execute(createCustomerSchema.parse(req.body));
    // A senha temporária só existe nesta resposta: evita que fique em cache de proxies.
    res.set('Cache-Control', 'no-store').status(201).json(result);
  });

  return router;
}
