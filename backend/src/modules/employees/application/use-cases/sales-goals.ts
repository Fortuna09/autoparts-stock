import { NotFoundError } from '../../../../shared/domain/errors.js';
import type { EmployeeRepository, SalesGoalRepository } from '../../domain/employee-repository.js';
import { createGoal, toGoalMonth } from '../../domain/goal.js';
import { toSalesGoalDto, type SalesGoalDto } from '../employee-dto.js';

const HISTORY_LIMIT = 24;

/** Metas mensais de faturamento, definidas pelo admin para cada vendedor. */
export class SalesGoalsUseCase {
  constructor(
    private readonly employees: EmployeeRepository,
    private readonly goals: SalesGoalRepository,
  ) {}

  async list(employeeId: string): Promise<SalesGoalDto[]> {
    await this.ensureEmployee(employeeId);
    return (await this.goals.listByEmployee(employeeId, HISTORY_LIMIT)).map(toSalesGoalDto);
  }

  /** `targetCents` null remove a meta do mês. Definir de novo substitui (uma meta por mês). */
  async set(input: {
    employeeId: string;
    month: string;
    targetCents: number | null;
    actorId: string;
  }): Promise<SalesGoalDto[]> {
    await this.ensureEmployee(input.employeeId);

    if (input.targetCents === null) {
      await this.goals.remove(input.employeeId, toGoalMonth(input.month));
    } else {
      await this.goals.upsert(
        createGoal({
          employeeId: input.employeeId,
          month: input.month,
          targetCents: input.targetCents,
          setBy: input.actorId,
        }),
      );
    }
    return this.list(input.employeeId);
  }

  private async ensureEmployee(employeeId: string): Promise<void> {
    if (!(await this.employees.findById(employeeId))) throw new NotFoundError('Funcionário');
  }
}
