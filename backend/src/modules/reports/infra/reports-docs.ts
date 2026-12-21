import { z } from 'zod';
import { cents, type ModuleDocs } from '../../../shared/infra/http/api-docs/route-docs.js';
import { periodQuerySchema } from '../../../shared/infra/http/schemas.js';
import type { CommissionReport } from '../application/use-cases/get-commission-report.js';
import type { SalesReport } from '../application/use-cases/get-sales-report.js';
import type { SellerPerformance } from '../application/use-cases/get-seller-performance.js';
import type { StockReport } from '../application/use-cases/get-stock-report.js';

const count = z.number().int();
const period = z.strictObject({ from: z.iso.date(), to: z.iso.date() });

const salesReport = z
  .strictObject({
    period,
    totals: z.strictObject({
      salesCount: count,
      cancelledCount: count,
      revenueCents: cents,
      commissionCents: cents,
      itemsSold: count,
      averageTicketCents: cents,
    }),
    daily: z.array(z.strictObject({ date: z.iso.date(), salesCount: count, revenueCents: cents })).describe('Um ponto por dia, inclusive sem venda.'),
    topProducts: z.array(
      z.strictObject({ productId: z.uuid(), sku: z.string(), productName: z.string(), quantity: count, revenueCents: cents }),
    ),
  })
  .meta({ id: 'SalesReport' }) satisfies z.ZodType<SalesReport>;

const commissionReport = z
  .strictObject({
    period,
    employees: z.array(
      z.strictObject({
        employeeId: z.uuid(),
        employeeName: z.string(),
        currentCommissionRate: z.number(),
        active: z.boolean(),
        salesCount: count,
        revenueCents: cents,
        commissionCents: cents,
        averageTicketCents: cents,
        shareOfRevenue: z.number().describe('Participação no faturamento, de 0 a 1.'),
      }),
    ),
    totals: z.strictObject({ salesCount: count, revenueCents: cents, commissionCents: cents }),
  })
  .meta({ id: 'CommissionReport' }) satisfies z.ZodType<CommissionReport>;

const stockReport = z
  .strictObject({
    totals: z.strictObject({
      totalProducts: count,
      totalUnits: count,
      inventoryCostCents: cents,
      inventoryValueCents: cents,
      lowStockCount: count,
      potentialProfitCents: cents,
    }),
    lowStock: z.array(
      z.strictObject({
        id: z.uuid(),
        sku: z.string(),
        name: z.string(),
        category: z.string(),
        stockQuantity: count,
        minStock: count,
      }),
    ),
  })
  .meta({ id: 'StockReport' }) satisfies z.ZodType<StockReport>;

const goalProgress = z.strictObject({
  month: z.string().describe('AAAA-MM'),
  targetCents: cents.nullable().describe('Meta do mês em centavos; null = sem meta.'),
  salesCount: count,
  revenueCents: cents,
  commissionCents: cents,
  progress: z.number().nullable().describe('Fração da meta já vendida (0.5 = 50%).'),
  remainingCents: cents.nullable().describe('Quanto falta para a meta, em centavos.'),
});

const sellerPerformance = z
  .strictObject({
    current: goalProgress.extend({
      daysLeft: count.describe('Dias restantes no mês, contando hoje.'),
      dailyNeededCents: cents.nullable().describe('Média por dia para bater a meta, em centavos.'),
      projectedRevenueCents: cents.describe('Faturamento projetado para o fim do mês, em centavos.'),
    }),
    history: z.array(goalProgress),
    goalsHit: z.strictObject({ hit: count, withGoal: count }),
  })
  .meta({ id: 'SellerPerformance' }) satisfies z.ZodType<SellerPerformance>;

export const reportsDocs: ModuleDocs = {
  tag: 'Relatórios',
  description: 'Visão gerencial. Sem período, usa o mês corrente; o máximo é de 366 dias.',
  routes: [
    { method: 'get', path: '/sales', summary: 'Vendas no período', access: ['ADMIN'], query: periodQuerySchema, response: salesReport },
    {
      method: 'get',
      path: '/commissions',
      summary: 'Comissão por vendedor',
      access: ['ADMIN'],
      query: periodQuerySchema,
      response: commissionReport,
    },
    { method: 'get', path: '/stock', summary: 'Situação do estoque', access: ['ADMIN'], response: stockReport },
  ],
};

export const sellerReportsDocs: ModuleDocs = {
  tag: 'Relatórios do vendedor',
  description: 'Desempenho do próprio vendedor.',
  routes: [
    {
      method: 'get',
      path: '/performance',
      summary: 'Meta do mês e histórico',
      access: ['SELLER'],
      response: sellerPerformance,
      errors: [404],
    },
  ],
};
