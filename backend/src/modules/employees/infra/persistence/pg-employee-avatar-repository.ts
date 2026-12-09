import type { Database } from '../../../../shared/infra/database/database.js';
import type { Avatar, AvatarContentType } from '../../domain/avatar.js';
import type { EmployeeAvatarRepository } from '../../domain/employee-repository.js';

interface AvatarRow {
  content_type: AvatarContentType;
  /** `pg` devolve Buffer; o PGlite (testes) devolve Uint8Array — normalizamos para Buffer. */
  data: Uint8Array;
  updated_at: Date;
}

export class PgEmployeeAvatarRepository implements EmployeeAvatarRepository {
  constructor(private readonly db: Database) {}

  async find(employeeId: string): Promise<Avatar | null> {
    const row = await this.db.queryOne<AvatarRow>(
      'SELECT content_type, data, updated_at FROM employee_avatars WHERE employee_id = $1',
      [employeeId],
    );
    if (!row) return null;
    return { contentType: row.content_type, data: Buffer.from(row.data), updatedAt: row.updated_at };
  }

  async save(employeeId: string, avatar: Avatar): Promise<void> {
    await this.db.query(
      `INSERT INTO employee_avatars (employee_id, content_type, data, updated_at)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (employee_id)
       DO UPDATE SET content_type = EXCLUDED.content_type, data = EXCLUDED.data, updated_at = EXCLUDED.updated_at`,
      [employeeId, avatar.contentType, avatar.data, avatar.updatedAt],
    );
  }

  async remove(employeeId: string): Promise<void> {
    await this.db.query('DELETE FROM employee_avatars WHERE employee_id = $1', [employeeId]);
  }
}
