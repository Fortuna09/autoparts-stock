import type { UserRole } from '../../../../shared/domain/auth.js';
import { ConflictError } from '../../../../shared/domain/errors.js';
import { toOffset } from '../../../../shared/application/pagination.js';
import type { Database } from '../../../../shared/infra/database/database.js';
import { isUniqueViolation, toContainsPattern } from '../../../../shared/infra/database/sql-helpers.js';
import { User } from '../../domain/user.js';
import type { UserListFilter, UserRepository } from '../../domain/user-repository.js';

interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: UserRole;
  active: boolean;
  created_at: Date;
  updated_at: Date;
}

const COLUMNS = 'id, name, email, password_hash, role, active, created_at, updated_at';

/** Mapper: converte linha do banco (snake_case) em entidade de domínio. */
function toDomain(row: UserRow): User {
  return User.restore({
    id: row.id,
    name: row.name,
    email: row.email,
    passwordHash: row.password_hash,
    role: row.role,
    active: row.active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  });
}

export class PgUserRepository implements UserRepository {
  constructor(private readonly db: Database) {}

  async findById(id: string): Promise<User | null> {
    const row = await this.db.queryOne<UserRow>(`SELECT ${COLUMNS} FROM users WHERE id = $1`, [id]);
    return row ? toDomain(row) : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const row = await this.db.queryOne<UserRow>(`SELECT ${COLUMNS} FROM users WHERE email = $1`, [email]);
    return row ? toDomain(row) : null;
  }

  async list(filter: UserListFilter): Promise<{ items: User[]; total: number }> {
    const params: unknown[] = [];
    let where = '';
    if (filter.search) {
      params.push(toContainsPattern(filter.search));
      where = `WHERE name ILIKE $1 OR email ILIKE $1`;
    }

    const [rows, countRow] = await Promise.all([
      this.db.query<UserRow>(
        `SELECT ${COLUMNS} FROM users ${where}
         ORDER BY name
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, filter.pageSize, toOffset(filter)],
      ),
      this.db.queryOne<{ total: number }>(`SELECT COUNT(*) AS total FROM users ${where}`, params),
    ]);

    return { items: rows.map(toDomain), total: countRow?.total ?? 0 };
  }

  async create(user: User): Promise<void> {
    try {
      await this.db.query(
        `INSERT INTO users (id, name, email, password_hash, role, active, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [user.id, user.name, user.email, user.passwordHash, user.role, user.active, user.createdAt, user.updatedAt],
      );
    } catch (error) {
      // Duas requisições simultâneas podem passar pela checagem do caso de uso;
      // a constraint UNIQUE do banco é quem garante a regra de verdade.
      if (isUniqueViolation(error, 'users_email_unique')) {
        throw new ConflictError('Já existe um usuário com este e-mail.');
      }
      throw error;
    }
  }

  async update(user: User): Promise<void> {
    await this.db.query(
      `UPDATE users SET name = $2, role = $3, active = $4, updated_at = $5 WHERE id = $1`,
      [user.id, user.name, user.role, user.active, user.updatedAt],
    );
  }
}
