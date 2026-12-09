import { ConflictError } from '../../../../shared/domain/errors.js';
import { toOffset } from '../../../../shared/application/pagination.js';
import type { Database } from '../../../../shared/infra/database/database.js';
import { isUniqueViolation, toContainsPattern } from '../../../../shared/infra/database/sql-helpers.js';
import { Product } from '../../domain/product.js';
import type { ProductListFilter, ProductRepository } from '../../domain/product-repository.js';

interface ProductRow {
  id: string;
  sku: string;
  name: string;
  description: string | null;
  category: string;
  brand: string | null;
  price_cents: number;
  cost_cents: number;
  stock_quantity: number;
  min_stock: number;
  active: boolean;
  image_updated_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

/** Colunas gravadas na tabela products. */
const WRITE_COLUMNS = `id, sku, name, description, category, brand, price_cents, cost_cents,
  stock_quantity, min_stock, active, created_at, updated_at`;

/**
 * Colunas lidas: + a data da imagem, por SUBCONSULTA (e não LEFT JOIN) — o PostgreSQL não
 * aceita `FOR UPDATE` no lado opcional de um outer join, e a baixa de estoque trava produtos.
 */
const COLUMNS = `${WRITE_COLUMNS},
  (SELECT i.updated_at FROM product_images i WHERE i.product_id = products.id) AS image_updated_at`;

function toDomain(row: ProductRow): Product {
  return Product.restore({
    id: row.id,
    sku: row.sku,
    name: row.name,
    description: row.description,
    category: row.category,
    brand: row.brand,
    priceCents: row.price_cents,
    costCents: row.cost_cents,
    stockQuantity: row.stock_quantity,
    minStock: row.min_stock,
    active: row.active,
    imageUpdatedAt: row.image_updated_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  });
}

export class PgProductRepository implements ProductRepository {
  constructor(private readonly db: Database) {}

  async findById(id: string): Promise<Product | null> {
    const row = await this.db.queryOne<ProductRow>(`SELECT ${COLUMNS} FROM products WHERE id = $1`, [id]);
    return row ? toDomain(row) : null;
  }

  async findBySku(sku: string): Promise<Product | null> {
    const row = await this.db.queryOne<ProductRow>(`SELECT ${COLUMNS} FROM products WHERE sku = $1`, [sku]);
    return row ? toDomain(row) : null;
  }

  async findManyForUpdate(ids: string[]): Promise<Product[]> {
    if (ids.length === 0) return [];
    // ORDER BY id => todas as transações travam as linhas na MESMA ordem, evitando deadlock
    // quando dois pedidos simultâneos contêm os mesmos produtos em ordens diferentes.
    const rows = await this.db.query<ProductRow>(
      `SELECT ${COLUMNS} FROM products WHERE id = ANY($1::uuid[]) ORDER BY id FOR UPDATE`,
      [ids],
    );
    return rows.map(toDomain);
  }

  async list(filter: ProductListFilter): Promise<{ items: Product[]; total: number }> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (!filter.includeInactive) conditions.push('active = TRUE');
    if (filter.search) {
      params.push(toContainsPattern(filter.search));
      conditions.push(`(name ILIKE $${params.length} OR sku ILIKE $${params.length} OR brand ILIKE $${params.length})`);
    }
    if (filter.category) {
      params.push(filter.category);
      conditions.push(`category = $${params.length}`);
    }
    if (filter.lowStock) conditions.push('stock_quantity <= min_stock');

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const [rows, countRow] = await Promise.all([
      this.db.query<ProductRow>(
        `SELECT ${COLUMNS} FROM products ${where}
         ORDER BY name
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, filter.pageSize, toOffset(filter)],
      ),
      this.db.queryOne<{ total: number }>(`SELECT COUNT(*) AS total FROM products ${where}`, params),
    ]);

    return { items: rows.map(toDomain), total: countRow?.total ?? 0 };
  }

  async listCategories(): Promise<string[]> {
    const rows = await this.db.query<{ category: string }>(
      'SELECT DISTINCT category FROM products WHERE active = TRUE ORDER BY category',
    );
    return rows.map((row) => row.category);
  }

  async create(product: Product): Promise<void> {
    try {
      await this.db.query(
        `INSERT INTO products (${WRITE_COLUMNS})
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
        [
          product.id, product.sku, product.name, product.description, product.category, product.brand,
          product.priceCents, product.costCents, product.stockQuantity, product.minStock, product.active,
          product.createdAt, product.updatedAt,
        ],
      );
    } catch (error) {
      if (isUniqueViolation(error, 'products_sku_unique')) {
        throw new ConflictError('Já existe um produto com este SKU.');
      }
      throw error;
    }
  }

  async update(product: Product): Promise<void> {
    await this.db.query(
      `UPDATE products SET
         name = $2, description = $3, category = $4, brand = $5, price_cents = $6, cost_cents = $7,
         stock_quantity = $8, min_stock = $9, active = $10, updated_at = $11
       WHERE id = $1`,
      [
        product.id, product.name, product.description, product.category, product.brand, product.priceCents,
        product.costCents, product.stockQuantity, product.minStock, product.active, product.updatedAt,
      ],
    );
  }
}
