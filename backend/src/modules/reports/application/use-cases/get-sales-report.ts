import type { DailySales, Period, ReportQueries, SalesTotals, TopProduct } from '../ports/report-queries.js';
import { resolvePeriod, todayIn } from '../period.js';

export interface SalesReport {
  period: Period;
  totals: SalesTotals & { averageTicketCents: number };
  daily: DailySales[];
  topProducts: TopProduct[];
}

export class GetSalesReportUseCase {
  constructor(
    private readonly queries: ReportQueries,
    private readonly timezone: string,
  ) {}

  async execute(input: Partial<Period>): Promise<SalesReport> {
    const period = resolvePeriod(input, todayIn(this.timezone));

    const [totals, daily, topProducts] = await Promise.all([
      this.queries.salesTotals(period),
      this.queries.dailySales(period),
      this.queries.topProducts(period, 10),
    ]);

    return {
      period,
      totals: {
        ...totals,
        averageTicketCents: totals.salesCount > 0 ? Math.round(totals.revenueCents / totals.salesCount) : 0,
      },
      daily,
      topProducts,
    };
  }
}
