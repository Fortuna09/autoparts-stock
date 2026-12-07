import type { LowStockProduct, ReportQueries, StockTotals } from '../ports/report-queries.js';

export interface StockReport {
  totals: StockTotals & { potentialProfitCents: number };
  lowStock: LowStockProduct[];
}

export class GetStockReportUseCase {
  constructor(private readonly queries: ReportQueries) {}

  async execute(): Promise<StockReport> {
    const [totals, lowStock] = await Promise.all([
      this.queries.stockTotals(),
      this.queries.lowStockProducts(50),
    ]);

    return {
      totals: { ...totals, potentialProfitCents: totals.inventoryValueCents - totals.inventoryCostCents },
      lowStock,
    };
  }
}
