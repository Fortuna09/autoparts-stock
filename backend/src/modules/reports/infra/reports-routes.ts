import { Router } from 'express';
import type { AuthGuards } from '../../../shared/infra/http/auth-guards.js';
import { periodQuerySchema } from '../../../shared/infra/http/schemas.js';
import type { GetCommissionReportUseCase } from '../application/use-cases/get-commission-report.js';
import type { GetSalesReportUseCase } from '../application/use-cases/get-sales-report.js';
import type { GetStockReportUseCase } from '../application/use-cases/get-stock-report.js';

export interface ReportsRoutesDeps {
  salesReport: GetSalesReportUseCase;
  commissionReport: GetCommissionReportUseCase;
  stockReport: GetStockReportUseCase;
  guards: AuthGuards;
}

/** Relatórios gerenciais — exclusivos para administradores. */
export function createReportsRouter(deps: ReportsRoutesDeps): Router {
  const router = Router();
  router.use(deps.guards.authenticate, deps.guards.authorize('ADMIN'));

  router.get('/sales', async (req, res) => {
    res.json(await deps.salesReport.execute(periodQuerySchema.parse(req.query)));
  });

  router.get('/commissions', async (req, res) => {
    res.json(await deps.commissionReport.execute(periodQuerySchema.parse(req.query)));
  });

  router.get('/stock', async (_req, res) => {
    res.json(await deps.stockReport.execute());
  });

  return router;
}
