import type { Database } from '../../../../shared/infra/database/database.js';
import type { VehicleModelRepository, VehicleModelWithCount } from '../../domain/vehicle-model.js';

interface VehicleRow {
  slug: string;
  make: string;
  name: string;
  generation: string | null;
  product_count: number;
}

export class PgVehicleModelRepository implements VehicleModelRepository {
  constructor(private readonly db: Database) {}

  async listWithProductCounts(): Promise<{
    models: VehicleModelWithCount[];
    genericCount: number;
    totalCount: number;
  }> {
    const [rows, generic, total] = await Promise.all([
      this.db.query<VehicleRow>(
        `SELECT v.slug, v.make, v.name, v.generation,
                (SELECT COUNT(*) FROM product_fitments f
                   JOIN products p ON p.id = f.product_id AND p.active
                  WHERE f.vehicle_slug = v.slug)::int AS product_count
           FROM vehicle_models v
          ORDER BY v.sort_order, v.name`,
      ),
      this.db.queryOne<{ total: number }>(
        `SELECT COUNT(*)::int AS total FROM products p
          WHERE p.active AND NOT EXISTS (SELECT 1 FROM product_fitments f WHERE f.product_id = p.id)`,
      ),
      this.db.queryOne<{ total: number }>('SELECT COUNT(*)::int AS total FROM products WHERE active'),
    ]);

    return {
      models: rows.map((row) => ({
        slug: row.slug,
        make: row.make,
        name: row.name,
        generation: row.generation,
        productCount: Number(row.product_count),
      })),
      genericCount: Number(generic?.total ?? 0),
      totalCount: Number(total?.total ?? 0),
    };
  }
}
