import { NotFoundError } from '../../../../shared/domain/errors.js';
import type { EmployeeRepository } from '../../domain/employee-repository.js';
import { toEmployeeDto, type EmployeeDto } from '../employee-dto.js';

export class GetEmployeeUseCase {
  constructor(private readonly employees: EmployeeRepository) {}

  async execute(employeeId: string): Promise<EmployeeDto> {
    const employee = await this.employees.findById(employeeId);
    if (!employee) throw new NotFoundError('Funcionário');
    return toEmployeeDto(employee);
  }
}
