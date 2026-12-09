import type { UnitOfWork } from '../../../../shared/application/ports/unit-of-work.js';
import { NotFoundError } from '../../../../shared/domain/errors.js';
import type { UpdateEmployeeProps } from '../../domain/employee.js';
import type { EmployeeRepository } from '../../domain/employee-repository.js';
import type { SellerAccountsGateway } from '../ports/seller-accounts.js';
import { toEmployeeDto, type EmployeeDto } from '../employee-dto.js';

export class UpdateEmployeeUseCase {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly employees: EmployeeRepository,
    private readonly accounts: SellerAccountsGateway,
  ) {}

  async execute(employeeId: string, changes: UpdateEmployeeProps): Promise<EmployeeDto> {
    return this.uow.run(async () => {
      const employee = await this.employees.findById(employeeId);
      if (!employee) throw new NotFoundError('Funcionário');

      const wasActive = employee.active;
      // Alterar a taxa NÃO muda comissões passadas: cada venda guarda a taxa vigente na época.
      employee.update(changes);
      await this.employees.update(employee);

      // Desligar o funcionário também bloqueia o login dele (e religar, libera).
      if (employee.userId && employee.active !== wasActive) {
        await this.accounts.setAccountActive(employee.userId, employee.active);
      }
      return toEmployeeDto(employee);
    });
  }
}
