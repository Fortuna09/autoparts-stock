import { Employee, type CreateEmployeeProps } from '../../domain/employee.js';
import type { EmployeeRepository } from '../../domain/employee-repository.js';
import { toEmployeeDto, type EmployeeDto } from '../employee-dto.js';

export class CreateEmployeeUseCase {
  constructor(private readonly employees: EmployeeRepository) {}

  async execute(input: CreateEmployeeProps): Promise<EmployeeDto> {
    const employee = Employee.create(input);
    await this.employees.create(employee);
    return toEmployeeDto(employee);
  }
}
