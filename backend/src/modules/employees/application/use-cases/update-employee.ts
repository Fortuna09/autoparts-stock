import { NotFoundError } from '../../../../shared/domain/errors.js';
import type { UpdateEmployeeProps } from '../../domain/employee.js';
import type { EmployeeRepository } from '../../domain/employee-repository.js';
import { toEmployeeDto, type EmployeeDto } from '../employee-dto.js';

export class UpdateEmployeeUseCase {
  constructor(private readonly employees: EmployeeRepository) {}

  async execute(employeeId: string, changes: UpdateEmployeeProps): Promise<EmployeeDto> {
    const employee = await this.employees.findById(employeeId);
    if (!employee) throw new NotFoundError('Funcionário');

    // Alterar a taxa NÃO muda comissões passadas: cada venda guarda a taxa vigente na época.
    employee.update(changes);
    await this.employees.update(employee);
    return toEmployeeDto(employee);
  }
}
