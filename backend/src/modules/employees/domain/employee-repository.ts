import type { PageQuery } from '../../../shared/application/pagination.js';
import type { Employee } from './employee.js';

export interface EmployeeListFilter extends PageQuery {
  search?: string;
  includeInactive?: boolean;
}

export interface EmployeeRepository {
  findById(id: string): Promise<Employee | null>;
  /** Funcionário ligado a um login de vendedor. */
  findByUserId(userId: string): Promise<Employee | null>;
  list(filter: EmployeeListFilter): Promise<{ items: Employee[]; total: number }>;
  create(employee: Employee): Promise<void>;
  update(employee: Employee): Promise<void>;
}
