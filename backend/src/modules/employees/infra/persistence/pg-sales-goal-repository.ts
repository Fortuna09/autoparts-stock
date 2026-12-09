import type { Database } from '../../../../shared/infra/database/database.js';
import type { SalesGoal } from '../../domain/goal.js';
import type { SalesGoalRepository } from '../../domain/employee-repository.js';

interface GoalRow {
  employee_id: string;
  month: string;
  target_cents: number;
  set_by: string | null;
  updated_at: Date;
}

export class PgSalesGoalRepository implements SalesGoalRepository {
  constructor(private readonly db: Database) {}

  async listByEmployee(employeeId: string, limit: number): Promise<SalesGoal[]> {
    const rows = await this.db.query<GoalRow>(
      `SELECT employee_id, month, target_cents, set_by, updated_at
         FROM employee_goals
        WHERE employee_id = $1
        ORDER BY month DESC
        LIMIT $2`,
      [employeeId, limit],
    );
    return rows.map((row) => ({
      employeeId: row.employee_id,
      month: row.month,
      targetCents: row.target_cents,
      setBy: row.set_by,
      updatedAt: row.updated_at,
    }));
  }

  async upsert(goal: SalesGoal): Promise<void> {
    await this.db.query(
      `INSERT INTO employee_goals (employee_id, month, target_cents, set_by, updated_at)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (employee_id, month)
       DO UPDATE SET target_cents = EXCLUDED.target_cents, set_by = EXCLUDED.set_by, updated_at = EXCLUDED.updated_at`,
      [goal.employeeId, goal.month, goal.targetCents, goal.setBy, goal.updatedAt],
    );
  }

  async remove(employeeId: string, month: string): Promise<void> {
    await this.db.query('DELETE FROM employee_goals WHERE employee_id = $1 AND month = $2', [employeeId, month]);
  }
}
