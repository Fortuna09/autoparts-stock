import { ConflictError } from '../../../../shared/domain/errors.js';
import { toOffset } from '../../../../shared/application/pagination.js';
import type { Database } from '../../../../shared/infra/database/database.js';
import { isUniqueViolation, toContainsPattern } from '../../../../shared/infra/database/sql-helpers.js';
import { Employee } from '../../domain/employee.js';
import type { EmployeeListFilter, EmployeeRepository } from '../../domain/employee-repository.js';

interface EmployeeRow {
  id: string;
  name: string;
  email: string | null;
  commission_rate: number;
  active: boolean;
  hired_at: string;
  user_id: string | null;
  created_at: Date;
  updated_at: Date;
}

const COLUMNS = 'id, name, email, commission_rate, active, hired_at, user_id, created_at, updated_at';

function toDomain(row: EmployeeRow): Employee {
  return Employee.restore({
    id: row.id,
    name: row.name,
    email: row.email,
    commissionRate: row.commission_rate,
    active: row.active,
    hiredAt: row.hired_at,
    userId: row.user_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  });
}

function translateError(error: unknown): never {
  if (isUniqueViolation(error, 'employees_email_unique')) {
    throw new ConflictError('Já existe um funcionário com este e-mail.');
  }
  if (isUniqueViolation(error, 'employees_user_unique')) {
    throw new ConflictError('Este login já está ligado a outro funcionário.');
  }
  throw error;
}

export class PgEmployeeRepository implements EmployeeRepository {
  constructor(private readonly db: Database) {}

  async findById(id: string): Promise<Employee | null> {
    const row = await this.db.queryOne<EmployeeRow>(`SELECT ${COLUMNS} FROM employees WHERE id = $1`, [id]);
    return row ? toDomain(row) : null;
  }

  async findByUserId(userId: string): Promise<Employee | null> {
    const row = await this.db.queryOne<EmployeeRow>(`SELECT ${COLUMNS} FROM employees WHERE user_id = $1`, [userId]);
    return row ? toDomain(row) : null;
  }

  async list(filter: EmployeeListFilter): Promise<{ items: Employee[]; total: number }> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (!filter.includeInactive) conditions.push('active = TRUE');
    if (filter.search) {
      params.push(toContainsPattern(filter.search));
      conditions.push(`(name ILIKE $${params.length} OR email ILIKE $${params.length})`);
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const [rows, countRow] = await Promise.all([
      this.db.query<EmployeeRow>(
        `SELECT ${COLUMNS} FROM employees ${where}
         ORDER BY name
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, filter.pageSize, toOffset(filter)],
      ),
      this.db.queryOne<{ total: number }>(`SELECT COUNT(*) AS total FROM employees ${where}`, params),
    ]);

    return { items: rows.map(toDomain), total: countRow?.total ?? 0 };
  }

  async create(employee: Employee): Promise<void> {
    await this.db
      .query(
        `INSERT INTO employees (${COLUMNS}) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          employee.id, employee.name, employee.email, employee.commissionRate, employee.active,
          employee.hiredAt, employee.userId, employee.createdAt, employee.updatedAt,
        ],
      )
      .catch(translateError);
  }

  async update(employee: Employee): Promise<void> {
    await this.db
      .query(
        `UPDATE employees SET name = $2, email = $3, commission_rate = $4, active = $5, user_id = $6, updated_at = $7
         WHERE id = $1`,
        [
          employee.id, employee.name, employee.email, employee.commissionRate, employee.active,
          employee.userId, employee.updatedAt,
        ],
      )
      .catch(translateError);
  }
}
