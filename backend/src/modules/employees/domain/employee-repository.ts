import type { PageQuery } from '../../../shared/application/pagination.js';
import type { Avatar } from './avatar.js';
import type { Employee } from './employee.js';
import type { SalesGoal } from './goal.js';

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

/** Foto do vendedor (tabela própria, lida só quando alguém pede a imagem). */
export interface EmployeeAvatarRepository {
  find(employeeId: string): Promise<Avatar | null>;
  save(employeeId: string, avatar: Avatar): Promise<void>;
  remove(employeeId: string): Promise<void>;
}

/** Metas mensais de faturamento. */
export interface SalesGoalRepository {
  listByEmployee(employeeId: string, limit: number): Promise<SalesGoal[]>;
  /** Cria ou substitui a meta do mês (uma meta por vendedor por mês). */
  upsert(goal: SalesGoal): Promise<void>;
  remove(employeeId: string, month: string): Promise<void>;
}
