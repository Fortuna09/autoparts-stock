import { toOffset, type PageQuery } from '../../../../shared/application/pagination.js';
import type { Database } from '../../../../shared/infra/database/database.js';
import type { StockMovementRepository } from '../../domain/product-repository.js';
import type { StockMovement, StockMovementType } from '../../domain/stock-movement.js';

interface StockMovementRow {
  id: string;
  product_id: string;
  type: StockMovementType;
  quantity: number;
  balance_after: number;
  reason: string | null;
  reference_id: string | null;
  user_id: string | null;
  created_at: Date;
}

function toDomain(row: StockMovementRow): StockMovement {
  return {
    id: row.id,
    productId: row.product_id,
    type: row.type,
    quantity: row.quantity,
    balanceAfter: row.balance_after,
    reason: row.reason,
    referenceId: row.reference_id,
    userId: row.user_id,
    createdAt: row.created_at,
  };
}

export class PgStockMovementRepository implements StockMovementRepository {
  constructor(private readonly db: Database) {}

  async add(movement: StockMovement): Promise<void> {
    await this.db.query(
      `INSERT INTO stock_movements
         (id, product_id, type, quantity, balance_after, reason, reference_id, user_id, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        movement.id, movement.productId, movement.type, movement.quantity, movement.balanceAfter,
        movement.reason, movement.referenceId, movement.userId, movement.createdAt,
      ],
    );
  }

  async listByProduct(productId: string, query: PageQuery): Promise<{ items: StockMovement[]; total: number }> {
    const [rows, countRow] = await Promise.all([
      this.db.query<StockMovementRow>(
        `SELECT id, product_id, type, quantity, balance_after, reason, reference_id, user_id, created_at
         FROM stock_movements WHERE product_id = $1
         ORDER BY created_at DESC
         LIMIT $2 OFFSET $3`,
        [productId, query.pageSize, toOffset(query)],
      ),
      this.db.queryOne<{ total: number }>(
        'SELECT COUNT(*) AS total FROM stock_movements WHERE product_id = $1',
        [productId],
      ),
    ]);
    return { items: rows.map(toDomain), total: countRow?.total ?? 0 };
  }
}
