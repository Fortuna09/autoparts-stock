import { createPage, type Page } from '../../../../shared/application/pagination.js';
import type { EmployeeListFilter, EmployeeRepository } from '../../domain/employee-repository.js';
import { toEmployeeDto, type EmployeeDto } from '../employee-dto.js';

export class ListEmployeesUseCase {
  constructor(private readonly employees: EmployeeRepository) {}

  async execute(filter: EmployeeListFilter): Promise<Page<EmployeeDto>> {
    const { items, total } = await this.employees.list(filter);
    return createPage(items.map(toEmployeeDto), total, filter);
  }
}
