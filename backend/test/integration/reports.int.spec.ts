import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { EmployeeDto } from '../../src/modules/employees/application/employee-dto.js';
import type { ProductDto } from '../../src/modules/inventory/application/inventory-dtos.js';
import { todayIn } from '../../src/modules/reports/application/period.js';
import type { CommissionReport } from '../../src/modules/reports/application/use-cases/get-commission-report.js';
import type { SalesReport } from '../../src/modules/reports/application/use-cases/get-sales-report.js';
import type { StockReport } from '../../src/modules/reports/application/use-cases/get-stock-report.js';
import type { SaleDetailsDto } from '../../src/modules/sales/application/sale-dtos.js';
import type { Page } from '../../src/shared/application/pagination.js';
import type { ApiClient } from './support/api-client.js';
import { startTestApp, TEST_TIMEZONE, type TestApp } from './support/test-app.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

interface SaleRow {
  status: 'COMPLETED' | 'CANCELLED';
  total_cents: number;
  commission_cents: number;
  employee_id: string;
  day: string;
}

/*
 * Os relatórios são SQL agregado (CQRS "lite"). Para conferir os números, os testes buscam as
 * linhas cruas das vendas e recalculam os totais em JavaScript: um "oráculo" independente da
 * query que está sendo testada.
 */
describe('relatórios gerenciais', () => {
  let app: TestApp;
  let admin: ApiClient;
  /** Últimos 90 dias até hoje (no fuso da loja): cobre os ~60 dias de vendas do seed. */
  let period: { from: string; to: string };
  let query: string;

  beforeAll(async () => {
    app = await startTestApp();
    admin = await app.loginAsAdmin();

    const to = todayIn(TEST_TIMEZONE);
    const from = new Date(Date.parse(to) - 89 * DAY_MS).toISOString().slice(0, 10);
    period = { from, to };
    query = `from=${from}&to=${to}`;
  });

  afterAll(async () => {
    await app?.close();
  });

  /** Vendas do período, com o dia calculado no fuso da sessão (o mesmo que o relatório usa). */
  async function salesInPeriod(): Promise<SaleRow[]> {
    return app.db.query<SaleRow>(
      `SELECT status, total_cents, commission_cents, employee_id, created_at::date::text AS day
         FROM sales
        WHERE created_at::date BETWEEN $1 AND $2`,
      [period.from, period.to],
    );
  }

  describe('vendas', () => {
    it('os totais batem com as vendas do banco', async () => {
      const report = await admin.get<SalesReport>(`/reports/sales?${query}`);
      const rows = await salesInPeriod();
      const completed = rows.filter((row) => row.status === 'COMPLETED');

      expect(report.status).toBe(200);
      expect(report.body.period).toEqual(period);
      expect(report.body.totals).toMatchObject({
        salesCount: completed.length,
        cancelledCount: rows.length - completed.length,
        revenueCents: sum(completed.map((row) => row.total_cents)),
        commissionCents: sum(completed.map((row) => row.commission_cents)),
      });
      expect(report.body.totals.salesCount).toBeGreaterThan(50);
      expect(report.body.totals.averageTicketCents).toBe(
        Math.round(report.body.totals.revenueCents / report.body.totals.salesCount),
      );
    });

    it('a série diária tem um ponto por dia (inclusive sem venda) e soma o total do período', async () => {
      const report = await admin.get<SalesReport>(`/reports/sales?${query}`);
      const { daily, totals } = report.body;

      expect(daily).toHaveLength(90);
      expect(daily[0]?.date).toBe(period.from);
      expect(daily.at(-1)?.date).toBe(period.to);
      expect(sum(daily.map((day) => day.revenueCents))).toBe(totals.revenueCents);
      expect(sum(daily.map((day) => day.salesCount))).toBe(totals.salesCount);
    });

    it('o ranking de produtos vem ordenado por faturamento (top 10)', async () => {
      const { topProducts } = (await admin.get<SalesReport>(`/reports/sales?${query}`)).body;
      const revenues = topProducts.map((product) => product.revenueCents);

      expect(topProducts.length).toBeGreaterThan(0);
      expect(topProducts.length).toBeLessThanOrEqual(10);
      expect(revenues).toEqual([...revenues].sort((a, b) => b - a));
    });

    it('sem filtros, usa o mês corrente até hoje', async () => {
      const today = todayIn(TEST_TIMEZONE);
      const report = await admin.get<SalesReport>('/reports/sales');

      expect(report.body.period).toEqual({ from: `${today.slice(0, 7)}-01`, to: today });
    });

    it('uma venda nova entra no relatório e, cancelada, sai do faturamento', async () => {
      const before = (await admin.get<SalesReport>(`/reports/sales?${query}`)).body.totals;
      const [seller] = (await admin.get<Page<EmployeeDto>>('/employees')).body.items;
      const product = (await admin.get<Page<ProductDto>>('/products?pageSize=100')).body.items.find(
        (item) => item.stockQuantity > 0,
      );

      const sale = await admin.post<SaleDetailsDto>('/sales', {
        employeeId: seller!.id,
        items: [{ productId: product!.id, quantity: 1 }],
      });
      const afterSale = (await admin.get<SalesReport>(`/reports/sales?${query}`)).body.totals;

      expect(afterSale.salesCount).toBe(before.salesCount + 1);
      expect(afterSale.revenueCents).toBe(before.revenueCents + sale.body.totalCents);

      await admin.post(`/sales/${sale.body.id}/cancel`, { reason: 'Teste de relatório' });
      const afterCancel = (await admin.get<SalesReport>(`/reports/sales?${query}`)).body.totals;

      expect(afterCancel.salesCount).toBe(before.salesCount);
      expect(afterCancel.cancelledCount).toBe(before.cancelledCount + 1);
      expect(afterCancel.revenueCents).toBe(before.revenueCents);
    });
  });

  describe('comissões', () => {
    it('cada vendedor recebe a soma das comissões gravadas nas suas vendas', async () => {
      const report = await admin.get<CommissionReport>(`/reports/commissions?${query}`);
      const completed = (await salesInPeriod()).filter((row) => row.status === 'COMPLETED');

      expect(report.status).toBe(200);
      expect(report.body.employees).toHaveLength(5);
      for (const employee of report.body.employees) {
        const own = completed.filter((row) => row.employee_id === employee.employeeId);
        expect(employee.salesCount).toBe(own.length);
        expect(employee.commissionCents).toBe(sum(own.map((row) => row.commission_cents)));
      }
      expect(report.body.totals.commissionCents).toBe(sum(completed.map((row) => row.commission_cents)));
    });

    it('as participações no faturamento somam 100%', async () => {
      const { employees } = (await admin.get<CommissionReport>(`/reports/commissions?${query}`)).body;

      expect(sum(employees.map((employee) => employee.shareOfRevenue))).toBeCloseTo(1, 10);
    });
  });

  describe('estoque', () => {
    it('totais de unidades, custo, valor de venda e estoque baixo batem com os produtos ativos', async () => {
      const report = await admin.get<StockReport>('/reports/stock');
      const products = await app.db.query<{
        stock_quantity: number;
        min_stock: number;
        cost_cents: number;
        price_cents: number;
      }>('SELECT stock_quantity, min_stock, cost_cents, price_cents FROM products WHERE active');

      const cost = sum(products.map((p) => p.stock_quantity * p.cost_cents));
      const value = sum(products.map((p) => p.stock_quantity * p.price_cents));

      expect(report.body.totals).toEqual({
        totalProducts: products.length,
        totalUnits: sum(products.map((p) => p.stock_quantity)),
        inventoryCostCents: cost,
        inventoryValueCents: value,
        potentialProfitCents: value - cost,
        lowStockCount: products.filter((p) => p.stock_quantity <= p.min_stock).length,
      });
      expect(report.body.lowStock.every((p) => p.stockQuantity <= p.minStock)).toBe(true);
    });
  });

  describe('validação e acesso', () => {
    it('recusa período invertido, maior que 366 dias ou com data inválida (400)', async () => {
      expect((await admin.get('/reports/sales?from=2026-12-10&to=2026-12-01')).status).toBe(400);
      expect((await admin.get('/reports/sales?from=2024-01-01&to=2026-01-01')).status).toBe(400);
      expect((await admin.get('/reports/sales?from=01/12/2026')).status).toBe(400);
    });

    it('usuário padrão não acessa nenhum relatório (403)', async () => {
      const sellerUser = await app.loginAsSeller();

      for (const path of ['/reports/sales', '/reports/commissions', '/reports/stock']) {
        expect((await sellerUser.get(path)).status).toBe(403);
      }
    });
  });
});
