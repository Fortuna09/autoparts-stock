import { Router } from 'express';
import { currentUser, type AuthGuards } from '../../../shared/infra/http/auth-guards.js';
import type { GetSellerPerformanceUseCase } from '../application/use-cases/get-seller-performance.js';

export interface SellerReportsRoutesDeps {
  sellerPerformance: GetSellerPerformanceUseCase;
  guards: AuthGuards;
}

/**
 * Relatórios do PRÓPRIO vendedor (`/reports/me/...`). Ficam num router separado porque os
 * relatórios gerenciais de `/reports` são exclusivos do admin.
 */
export function createSellerReportsRouter(deps: SellerReportsRoutesDeps): Router {
  const router = Router();
  router.use(deps.guards.authenticate, deps.guards.authorize('SELLER'));

  router.get('/performance', async (req, res) => {
    res.json(await deps.sellerPerformance.execute(currentUser(req).id));
  });

  return router;
}
