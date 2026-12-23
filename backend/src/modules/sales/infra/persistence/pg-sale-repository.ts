import { toOffset } from '../../../../shared/application/pagination.js';
import type { Database } from '../../../../shared/infra/database/database.js';
import { Sale, type SaleChannel, type SaleItem, type SaleStatus } from '../../domain/sale.js';
import type { SaleListFilter, SaleRepository, SaleSummary } from '../../domain/sale-repository.js';

interface SaleRow {
  id: string;
  channel: SaleChannel;
  employee_id: string | null;
  seller_name: string | null;
  created_by: string;
  customer_id: string | null;
  customer_name: string | null;
  status: SaleStatus;
  total_cents: number;
  commission_rate: number;
  commission_cents: number;
  created_at: Date;
  cancelled_at: Date | null;
  cancelled_by: string | null;
  cancel_reason: string | null;
}

interface SaleItemRow {
  product_id: string;
  sku: string;
  product_name: string;
  quantity: number;
  unit_price_cents: number;
  subtotal_cents: number;
}

interface SaleSummaryRow {
  id: string;
  channel: SaleChannel;
  employee_id: string | null;
  seller_name: string | null;
  created_by: string;
  customer_id: string | null;
  customer_name: string | null;
  status: SaleStatus;
  total_cents: number;
  commission_cents: number;
  items_count: number;
  created_at: Date;
}

const SALE_COLUMNS = `id, channel, employee_id, seller_name, created_by, customer_id, customer_name, status,
  total_cents, commission_rate, commission_cents, created_at, cancelled_at, cancelled_by, cancel_reason`;

function toItem(row: SaleItemRow): SaleItem {
  return {
    productId: row.product_id,
    sku: row.sku,
    productName: row.product_name,
    quantity: row.quantity,
    unitPriceCents: row.unit_price_cents,
    subtotalCents: row.subtotal_cents,
  };
}

function toDomain(row: SaleRow, items: SaleItemRow[]): Sale {
  return Sale.restore({
    id: row.id,
    channel: row.channel,
    employeeId: row.employee_id,
    sellerName: row.seller_name,
    createdBy: row.created_by,
    customerId: row.customer_id,
    customerName: row.customer_name,
    status: row.status,
    items: items.map(toItem),
    totalCents: row.total_cents,
    commissionRate: row.commission_rate,
    commissionCents: row.commission_cents,
    createdAt: row.created_at,
    cancelledAt: row.cancelled_at,
    cancelledBy: row.cancelled_by,
    cancelReason: row.cancel_reason,
  });
}

export class PgSaleRepository implements SaleRepository {
  constructor(private readonly db: Database) {}

  async create(sale: Sale, idempotencyKey?: string): Promise<void> {
    await this.db.query(
      `INSERT INTO sales (${SALE_COLUMNS}, idempotency_key)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)`,
      [
        sale.id, sale.channel, sale.employeeId, sale.sellerName, sale.createdBy, sale.customerId,
        sale.customerName, sale.status, sale.totalCents, sale.commissionRate, sale.commissionCents,
        sale.createdAt, sale.cancelledAt, sale.cancelledBy, sale.cancelReason, idempotencyKey ?? null,
      ],
    );

    // UNNEST: insere N itens em UMA única ida ao banco, passando um array por coluna.
    const items = sale.items;
    await this.db.query(
      `INSERT INTO sale_items (sale_id, product_id, sku, product_name, quantity, unit_price_cents, subtotal_cents)
       SELECT $1::uuid, * FROM UNNEST($2::uuid[], $3::text[], $4::text[], $5::int[], $6::int[], $7::bigint[])`,
      [
        sale.id,
        items.map((item) => item.productId),
        items.map((item) => item.sku),
        items.map((item) => item.productName),
        items.map((item) => item.quantity),
        items.map((item) => item.unitPriceCents),
        items.map((item) => item.subtotalCents),
      ],
    );
  }

  findById(id: string): Promise<Sale | null> {
    return this.load(id, false);
  }

  findByIdForUpdate(id: string): Promise<Sale | null> {
    return this.load(id, true);
  }

  async findByIdempotencyKeyForUpdate(createdBy: string, idempotencyKey: string): Promise<Sale | null> {
    // Ainda não há linha para travar com FOR UPDATE, então a trava é na própria chave.
    await this.db.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [`sale:${createdBy}:${idempotencyKey}`]);
    const row = await this.db.queryOne<{ id: string }>(
      'SELECT id FROM sales WHERE created_by = $1 AND idempotency_key = $2',
      [createdBy, idempotencyKey],
    );
    return row ? this.load(row.id, false) : null;
  }

  async update(sale: Sale): Promise<void> {
    await this.db.query(
      `UPDATE sales SET status = $2, cancelled_at = $3, cancelled_by = $4, cancel_reason = $5 WHERE id = $1`,
      [sale.id, sale.status, sale.cancelledAt, sale.cancelledBy, sale.cancelReason],
    );
  }

  async list(filter: SaleListFilter): Promise<{ items: SaleSummary[]; total: number }> {
    const conditions: string[] = [];
    const params: unknown[] = [];
    const add = (sql: string, value: unknown) => {
      params.push(value);
      conditions.push(sql.replace('?', `$${params.length}`));
    };

    if (filter.from) add('s.created_at >= ?::date', filter.from);
    if (filter.to) add(`s.created_at < (?::date + INTERVAL '1 day')`, filter.to);
    if (filter.employeeId) add('s.employee_id = ?', filter.employeeId);
    if (filter.status) add('s.status = ?', filter.status);
    if (filter.channel) add('s.channel = ?', filter.channel);
    if (filter.createdBy) add('s.created_by = ?', filter.createdBy);
    if (filter.customerId) add('s.customer_id = ?', filter.customerId);
    if (filter.sellerScope) {
      if (filter.sellerScope.employeeId) add('s.employee_id = ?', filter.sellerScope.employeeId);
      else conditions.push('FALSE');
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const [rows, countRow] = await Promise.all([
      this.db.query<SaleSummaryRow>(
        `SELECT s.id, s.channel, s.employee_id, s.seller_name, s.created_by, s.customer_id, s.customer_name,
                s.status, s.total_cents, s.commission_cents, s.created_at,
                (SELECT COUNT(*) FROM sale_items i WHERE i.sale_id = s.id) AS items_count
         FROM sales s ${where}
         ORDER BY s.created_at DESC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, filter.pageSize, toOffset(filter)],
      ),
      this.db.queryOne<{ total: number }>(`SELECT COUNT(*) AS total FROM sales s ${where}`, params),
    ]);

    return {
      items: rows.map((row) => ({
        id: row.id,
        channel: row.channel,
        employeeId: row.employee_id,
        sellerName: row.seller_name,
        createdBy: row.created_by,
        customerId: row.customer_id,
        customerName: row.customer_name,
        status: row.status,
        totalCents: row.total_cents,
        commissionCents: row.commission_cents,
        itemsCount: row.items_count,
        createdAt: row.created_at,
      })),
      total: countRow?.total ?? 0,
    };
  }

  async customerSummary(customerId: string) {
    const row = await this.db.queryOne<{ orders_count: number; total_spent_cents: number; last_order_at: Date | null }>(
      `SELECT COUNT(*)                      AS orders_count,
              COALESCE(SUM(total_cents), 0) AS total_spent_cents,
              MAX(created_at)               AS last_order_at
         FROM sales
        WHERE customer_id = $1 AND status = 'COMPLETED'`,
      [customerId],
    );
    return {
      ordersCount: row?.orders_count ?? 0,
      totalSpentCents: row?.total_spent_cents ?? 0,
      lastOrderAt: row?.last_order_at ?? null,
    };
  }

  private async load(id: string, forUpdate: boolean): Promise<Sale | null> {
    const row = await this.db.queryOne<SaleRow>(
      `SELECT ${SALE_COLUMNS} FROM sales WHERE id = $1 ${forUpdate ? 'FOR UPDATE' : ''}`,
      [id],
    );
    if (!row) return null;

    const items = await this.db.query<SaleItemRow>(
      `SELECT product_id, sku, product_name, quantity, unit_price_cents, subtotal_cents
       FROM sale_items WHERE sale_id = $1 ORDER BY product_name`,
      [id],
    );
    return toDomain(row, items);
  }
}
