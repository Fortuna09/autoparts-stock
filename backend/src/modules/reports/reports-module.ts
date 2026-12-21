import type { HttpModule } from '../../app.js';
import type { Database } from '../../shared/infra/database/database.js';
import type { AuthGuards } from '../../shared/infra/http/auth-guards.js';
import { GetCommissionReportUseCase } from './application/use-cases/get-commission-report.js';
import { GetSalesReportUseCase } from './application/use-cases/get-sales-report.js';
import { GetSellerPerformanceUseCase } from './application/use-cases/get-seller-performance.js';
import { GetStockReportUseCase } from './application/use-cases/get-stock-report.js';
import { PgReportQueries } from './infra/pg-report-queries.js';
import { reportsDocs, sellerReportsDocs } from './infra/reports-docs.js';
import { createReportsRouter } from './infra/reports-routes.js';
import { createSellerReportsRouter } from './infra/seller-reports-routes.js';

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

  const sellerRouter = createSellerReportsRouter({
    sellerPerformance: new GetSellerPerformanceUseCase(queries, timezone),
    guards,
  });

  // A ORDEM importa: "/reports/me" precisa ser montado antes de "/reports" (que exige ADMIN).
  return [
    { basePath: '/reports/me', router: sellerRouter, docs: sellerReportsDocs },
    { basePath: '/reports', router, docs: reportsDocs },
  ];
}
