import { ConflictError, ValidationError } from '../../../../shared/domain/errors.js';
import { toOffset } from '../../../../shared/application/pagination.js';
import type { Database } from '../../../../shared/infra/database/database.js';
import {
  isForeignKeyViolation,
  isUniqueViolation,
  toContainsPattern,
} from '../../../../shared/infra/database/sql-helpers.js';
import { Product } from '../../domain/product.js';
import type { ProductListFilter, ProductRepository } from '../../domain/product-repository.js';
import { GENERIC_VEHICLE } from '../../domain/vehicle-model.js';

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
  vehicle_slugs: string[] | null;
  created_at: Date;
  updated_at: Date;
}

/** Colunas gravadas na tabela products. */
const WRITE_COLUMNS = `id, sku, name, description, category, brand, price_cents, cost_cents,
  stock_quantity, min_stock, active, created_at, updated_at`;

/**
 * Colunas lidas: + a data da imagem e os modelos de carro, por SUBCONSULTA (e não LEFT JOIN) —
 * o PostgreSQL não aceita `FOR UPDATE` no lado opcional de um outer join, e a baixa de estoque
 * trava produtos.
 */
const COLUMNS = `${WRITE_COLUMNS},
  (SELECT i.updated_at FROM product_images i WHERE i.product_id = products.id) AS image_updated_at,
  ARRAY(SELECT f.vehicle_slug FROM product_fitments f WHERE f.product_id = products.id
        ORDER BY f.vehicle_slug) AS vehicle_slugs`;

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
    vehicleSlugs: row.vehicle_slugs ?? [],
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
      const term = `$${params.length}`;
      // Também pelo carro: "gol" ou "honda" traz as peças que servem nele, mesmo sem citá-lo no nome.
      conditions.push(
        `(name ILIKE ${term} OR sku ILIKE ${term} OR brand ILIKE ${term} OR EXISTS (
           SELECT 1 FROM product_fitments f JOIN vehicle_models v ON v.slug = f.vehicle_slug
            WHERE f.product_id = products.id AND (v.name ILIKE ${term} OR v.make ILIKE ${term})))`,
      );
    }
    if (filter.category) {
      params.push(filter.category);
      conditions.push(`category = $${params.length}`);
    }
    if (filter.lowStock) conditions.push('stock_quantity <= min_stock');
    if (filter.vehicle === GENERIC_VEHICLE) {
      // Genérica = sem nenhum modelo específico.
      conditions.push('NOT EXISTS (SELECT 1 FROM product_fitments f WHERE f.product_id = products.id)');
    } else if (filter.vehicle) {
      params.push(filter.vehicle);
      conditions.push(
        `EXISTS (SELECT 1 FROM product_fitments f WHERE f.product_id = products.id AND f.vehicle_slug = $${params.length})`,
      );
    }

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
    if (product.vehicleSlugs.length > 0) await this.replaceVehicleFitments(product.id, product.vehicleSlugs);
  }

  /**
   * Troca os modelos de carro do produto num ÚNICO comando (atômico): remove os que saíram e
   * insere os novos. Modelo inexistente vira erro de validação (chave estrangeira).
   */
  async replaceVehicleFitments(productId: string, vehicleSlugs: readonly string[]): Promise<void> {
    try {
      await this.db.query(
        `WITH removed AS (
           DELETE FROM product_fitments WHERE product_id = $1 AND NOT (vehicle_slug = ANY($2::text[]))
         )
         INSERT INTO product_fitments (product_id, vehicle_slug)
         SELECT $1, slug FROM unnest($2::text[]) AS slug
         ON CONFLICT DO NOTHING`,
        [productId, [...vehicleSlugs]],
      );
    } catch (error) {
      if (isForeignKeyViolation(error)) throw new ValidationError('Modelo de carro não encontrado.');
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
