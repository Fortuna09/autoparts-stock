import type { HttpModule } from '../../app.js';
import type { Database } from '../../shared/infra/database/database.js';
import type { AuthGuards } from '../../shared/infra/http/auth-guards.js';
import { GetCommissionReportUseCase } from './application/use-cases/get-commission-report.js';
import { GetSalesReportUseCase } from './application/use-cases/get-sales-report.js';
import { GetStockReportUseCase } from './application/use-cases/get-stock-report.js';
import { PgReportQueries } from './infra/pg-report-queries.js';
import { createReportsRouter } from './infra/reports-routes.js';

export interface ReportsModuleDeps {
  db: Database;
  guards: AuthGuards;
  timezone: string;
}

export function createReportsModule({ db, guards, timezone }: ReportsModuleDeps): HttpModule[] {
  const queries = new PgReportQueries(db);

  const router = createReportsRouter({
    salesReport: new GetSalesReportUseCase(queries, timezone),
    commissionReport: new GetCommissionReportUseCase(queries, timezone),
    stockReport: new GetStockReportUseCase(queries),
    guards,
  });

  return [{ basePath: '/reports', router }];
}
