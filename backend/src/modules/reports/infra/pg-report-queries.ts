import type { Database } from '../../../shared/infra/database/database.js';
import type {
  DailySales,
  EmployeeCommission,
  LowStockProduct,
  Period,
  ReportQueries,
  SalesTotals,
  SellerMonth,
  StockTotals,
  TopProduct,
} from '../application/ports/report-queries.js';

// Intervalo meio-aberto [from 00:00, to+1 00:00) no fuso da sessão — inclui o dia "to" inteiro.
const IN_PERIOD = `s.created_at >= $1::date AND s.created_at < ($2::date + 1)`;

/**
 * Relatórios leem tabelas de vários módulos (vendas, funcionários, produtos).
 * Num monólito isso é aceitável para o lado de leitura; em microserviços, este módulo
 * passaria a montar a própria base de leitura consumindo eventos (ex.: "SaleCompleted").
 */
export class PgReportQueries implements ReportQueries {
  constructor(private readonly db: Database) {}

  async salesTotals({ from, to }: Period): Promise<SalesTotals> {
    const row = await this.db.queryOne<{
      sales_count: number;
      cancelled_count: number;
      revenue_cents: number;
      commission_cents: number;
      items_sold: number;
    }>(
      `SELECT
         COUNT(*) FILTER (WHERE s.status = 'COMPLETED')                          AS sales_count,
         COUNT(*) FILTER (WHERE s.status = 'CANCELLED')                          AS cancelled_count,
         COALESCE(SUM(s.total_cents) FILTER (WHERE s.status = 'COMPLETED'), 0)      AS revenue_cents,
         COALESCE(SUM(s.commission_cents) FILTER (WHERE s.status = 'COMPLETED'), 0) AS commission_cents,
         (SELECT COALESCE(SUM(i.quantity), 0)
            FROM sale_items i JOIN sales s ON s.id = i.sale_id
           WHERE s.status = 'COMPLETED' AND ${IN_PERIOD})                         AS items_sold
       FROM sales s
       WHERE ${IN_PERIOD}`,
      [from, to],
    );
    return {
      salesCount: row?.sales_count ?? 0,
      cancelledCount: row?.cancelled_count ?? 0,
      revenueCents: row?.revenue_cents ?? 0,
      commissionCents: row?.commission_cents ?? 0,
      itemsSold: row?.items_sold ?? 0,
    };
  }

  async dailySales({ from, to }: Period): Promise<DailySales[]> {
    // generate_series garante uma linha por dia, inclusive dias sem venda (gráfico sem "buracos").
    const rows = await this.db.query<{ date: string; sales_count: number; revenue_cents: number }>(
      `SELECT d::date AS date,
              COUNT(s.id) AS sales_count,
              COALESCE(SUM(s.total_cents), 0) AS revenue_cents
         FROM generate_series($1::date, $2::date, INTERVAL '1 day') AS d
         LEFT JOIN sales s
           ON s.status = 'COMPLETED'
          AND s.created_at >= d
          AND s.created_at < d + INTERVAL '1 day'
        GROUP BY d
        ORDER BY d`,
      [from, to],
    );
    return rows.map((row) => ({ date: row.date, salesCount: row.sales_count, revenueCents: row.revenue_cents }));
  }

  async topProducts({ from, to }: Period, limit: number): Promise<TopProduct[]> {
    const rows = await this.db.query<{
      product_id: string;
      sku: string;
      product_name: string;
      quantity: number;
      revenue_cents: number;
    }>(
      `SELECT i.product_id,
              MAX(i.sku)              AS sku,
              MAX(i.product_name)     AS product_name,
              SUM(i.quantity)         AS quantity,
              SUM(i.subtotal_cents)   AS revenue_cents
         FROM sale_items i
         JOIN sales s ON s.id = i.sale_id
        WHERE s.status = 'COMPLETED' AND ${IN_PERIOD}
        GROUP BY i.product_id
        ORDER BY revenue_cents DESC
        LIMIT $3`,
      [from, to, limit],
    );
    return rows.map((row) => ({
      productId: row.product_id,
      sku: row.sku,
      productName: row.product_name,
      quantity: row.quantity,
      revenueCents: row.revenue_cents,
    }));
  }

  async commissionByEmployee({ from, to }: Period): Promise<EmployeeCommission[]> {
    // LEFT JOIN: vendedores ativos aparecem mesmo sem vendas no período (comissão zero).
    const rows = await this.db.query<{
      employee_id: string;
      employee_name: string;
      commission_rate: number;
      active: boolean;
      sales_count: number;
      revenue_cents: number;
      commission_cents: number;
    }>(
      `SELECT e.id   AS employee_id,
              e.name AS employee_name,
              e.commission_rate,
              e.active,
              COUNT(s.id)                          AS sales_count,
              COALESCE(SUM(s.total_cents), 0)      AS revenue_cents,
              COALESCE(SUM(s.commission_cents), 0) AS commission_cents
         FROM employees e
         LEFT JOIN sales s
           ON s.employee_id = e.id
          AND s.status = 'COMPLETED'
          AND ${IN_PERIOD}
        GROUP BY e.id
       HAVING e.active OR COUNT(s.id) > 0
        ORDER BY revenue_cents DESC, e.name`,
      [from, to],
    );
    return rows.map((row) => ({
      employeeId: row.employee_id,
      employeeName: row.employee_name,
      currentCommissionRate: row.commission_rate,
      active: row.active,
      salesCount: row.sales_count,
      revenueCents: row.revenue_cents,
      commissionCents: row.commission_cents,
    }));
  }

  async sellerMonthly(userId: string, currentMonth: string, months: number): Promise<SellerMonth[] | null> {
    const employee = await this.db.queryOne<{ id: string }>('SELECT id FROM employees WHERE user_id = $1', [userId]);
    if (!employee) return null;

    // generate_series: uma linha por mês, inclusive meses sem venda e sem meta.
    // Os limites `m.month` (DATE) viram meia-noite no fuso da sessão — o mesmo dos demais relatórios.
    const rows = await this.db.query<{
      month: string;
      target_cents: number | null;
      sales_count: number;
      revenue_cents: number;
      commission_cents: number;
    }>(
      `SELECT to_char(m.month, 'YYYY-MM') AS month,
              g.target_cents,
              COUNT(s.id)                          AS sales_count,
              COALESCE(SUM(s.total_cents), 0)      AS revenue_cents,
              COALESCE(SUM(s.commission_cents), 0) AS commission_cents
         FROM generate_series($2::date - make_interval(months => $3 - 1), $2::date, INTERVAL '1 month') AS m(month)
         LEFT JOIN employee_goals g
           ON g.employee_id = $1 AND g.month = m.month::date
         LEFT JOIN sales s
           ON s.employee_id = $1
          AND s.status = 'COMPLETED'
          AND s.created_at >= m.month::date
          AND s.created_at < (m.month + INTERVAL '1 month')::date
        GROUP BY m.month, g.target_cents
        ORDER BY m.month`,
      [employee.id, currentMonth, months],
    );

    return rows.map((row) => ({
      month: row.month,
      targetCents: row.target_cents,
      salesCount: row.sales_count,
      revenueCents: row.revenue_cents,
      commissionCents: row.commission_cents,
    }));
  }

  async stockTotals(): Promise<StockTotals> {
    const row = await this.db.queryOne<{
      total_products: number;
      total_units: number;
      inventory_cost_cents: number;
      inventory_value_cents: number;
      low_stock_count: number;
    }>(
      `SELECT COUNT(*)                                          AS total_products,
              COALESCE(SUM(stock_quantity), 0)                  AS total_units,
              COALESCE(SUM(stock_quantity::bigint * cost_cents), 0)  AS inventory_cost_cents,
              COALESCE(SUM(stock_quantity::bigint * price_cents), 0) AS inventory_value_cents,
              COUNT(*) FILTER (WHERE stock_quantity <= min_stock)    AS low_stock_count
         FROM products
        WHERE active`,
    );
    return {
      totalProducts: row?.total_products ?? 0,
      totalUnits: row?.total_units ?? 0,
      inventoryCostCents: row?.inventory_cost_cents ?? 0,
      inventoryValueCents: row?.inventory_value_cents ?? 0,
      lowStockCount: row?.low_stock_count ?? 0,
    };
  }

  async lowStockProducts(limit: number): Promise<LowStockProduct[]> {
    const rows = await this.db.query<{
      id: string;
      sku: string;
      name: string;
      category: string;
      stock_quantity: number;
      min_stock: number;
    }>(
      `SELECT id, sku, name, category, stock_quantity, min_stock
         FROM products
        WHERE active AND stock_quantity <= min_stock
        ORDER BY (stock_quantity - min_stock), name
        LIMIT $1`,
      [limit],
    );
    return rows.map((row) => ({
      id: row.id,
      sku: row.sku,
      name: row.name,
      category: row.category,
      stockQuantity: row.stock_quantity,
      minStock: row.min_stock,
    }));
  }
}
