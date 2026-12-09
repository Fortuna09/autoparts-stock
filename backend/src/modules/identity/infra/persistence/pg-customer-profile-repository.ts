import type { Database } from '../../../../shared/infra/database/database.js';
import type { CustomerProfileData, CustomerProfileRepository } from '../../domain/customer-profile-repository.js';

export class PgCustomerProfileRepository implements CustomerProfileRepository {
  constructor(private readonly db: Database) {}

  async find(userId: string): Promise<CustomerProfileData> {
    // Subconsultas: o perfil pode ainda não existir (cliente que nunca editou) — vira tudo null.
    const row = await this.db.queryOne<{ phone: string | null; avatar_updated_at: Date | null }>(
      `SELECT (SELECT phone FROM customer_profiles WHERE user_id = $1)     AS phone,
              (SELECT updated_at FROM customer_avatars WHERE user_id = $1) AS avatar_updated_at`,
      [userId],
    );
    return { phone: row?.phone ?? null, avatarUpdatedAt: row?.avatar_updated_at ?? null };
  }

  async savePhone(userId: string, phone: string | null): Promise<void> {
    await this.db.query(
      `INSERT INTO customer_profiles (user_id, phone, updated_at) VALUES ($1, $2, now())
       ON CONFLICT (user_id) DO UPDATE SET phone = EXCLUDED.phone, updated_at = EXCLUDED.updated_at`,
      [userId, phone],
    );
  }
}
