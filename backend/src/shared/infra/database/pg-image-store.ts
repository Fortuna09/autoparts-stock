import type { ImageContentType, StoredImage } from '../../domain/image.js';
import type { Database } from './database.js';

interface ImageRow {
  content_type: ImageContentType;
  /** `pg` devolve Buffer; o PGlite (testes) devolve Uint8Array — normalizamos para Buffer. */
  data: Uint8Array;
  updated_at: Date;
}

/**
 * Persistência genérica de "uma imagem por dono" (product_images, employee_avatars, customer_avatars).
 * Todas têm o mesmo formato: <coluna-dona> PK, content_type, data, updated_at.
 * Tabela e coluna vêm do código (nunca do usuário), então interpolar é seguro aqui.
 */
export class PgImageStore {
  constructor(
    private readonly db: Database,
    private readonly table: 'product_images' | 'customer_avatars' | 'employee_avatars',
    private readonly ownerColumn: 'product_id' | 'user_id' | 'employee_id',
  ) {}

  async find(ownerId: string): Promise<StoredImage | null> {
    const row = await this.db.queryOne<ImageRow>(
      `SELECT content_type, data, updated_at FROM ${this.table} WHERE ${this.ownerColumn} = $1`,
      [ownerId],
    );
    if (!row) return null;
    return { contentType: row.content_type, data: Buffer.from(row.data), updatedAt: row.updated_at };
  }

  async save(ownerId: string, image: StoredImage): Promise<void> {
    await this.db.query(
      `INSERT INTO ${this.table} (${this.ownerColumn}, content_type, data, updated_at)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (${this.ownerColumn})
       DO UPDATE SET content_type = EXCLUDED.content_type, data = EXCLUDED.data, updated_at = EXCLUDED.updated_at`,
      [ownerId, image.contentType, image.data, image.updatedAt],
    );
  }

  async remove(ownerId: string): Promise<void> {
    await this.db.query(`DELETE FROM ${this.table} WHERE ${this.ownerColumn} = $1`, [ownerId]);
  }
}
