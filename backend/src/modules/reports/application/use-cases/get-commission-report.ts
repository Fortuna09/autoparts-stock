import type { EmployeeCommission, Period, ReportQueries } from '../ports/report-queries.js';
import { resolvePeriod, todayIn } from '../period.js';

export interface CommissionReport {
  period: Period;
  employees: Array<EmployeeCommission & { averageTicketCents: number; shareOfRevenue: number }>;
  totals: { salesCount: number; revenueCents: number; commissionCents: number };
}

export class GetCommissionReportUseCase {
  constructor(
    private readonly queries: ReportQueries,
    private readonly timezone: string,
  ) {}

  async execute(input: Partial<Period>): Promise<CommissionReport> {
    const period = resolvePeriod(input, todayIn(this.timezone));
    const rows = await this.queries.commissionByEmployee(period);

    const totals = rows.reduce(
      (acc, row) => ({
        salesCount: acc.salesCount + row.salesCount,
        revenueCents: acc.revenueCents + row.revenueCents,
        commissionCents: acc.commissionCents + row.commissionCents,
      }),
      { salesCount: 0, revenueCents: 0, commissionCents: 0 },
    );

    return {
      period,
      totals,
      employees: rows.map((row) => ({
        ...row,
        averageTicketCents: row.salesCount > 0 ? Math.round(row.revenueCents / row.salesCount) : 0,
        // Participação no faturamento do período (0 a 1), útil para ranking/metas.
        shareOfRevenue: totals.revenueCents > 0 ? row.revenueCents / totals.revenueCents : 0,
      })),
    };
  }
}
