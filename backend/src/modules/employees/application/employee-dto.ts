import type { Employee } from '../domain/employee.js';
import type { SalesGoal } from '../domain/goal.js';

export interface EmployeeDto {
  id: string;
  name: string;
  email: string | null;
  commissionRate: number;
  active: boolean;
  hiredAt: string;
  /** true quando o funcionário tem login de vendedor (o e-mail é o login). */
  hasLogin: boolean;
  phone: string | null;
  /**
   * Versão da foto (timestamp) ou null sem foto. O front monta a URL
   * `/api/employees/:id/avatar?v=<versão>`: trocar a foto muda a URL e fura o cache.
   */
  avatarVersion: number | null;
  createdAt: string;
}

export function toEmployeeDto(employee: Employee): EmployeeDto {
  return {
    id: employee.id,
    name: employee.name,
    email: employee.email,
    commissionRate: employee.commissionRate,
    active: employee.active,
    hiredAt: employee.hiredAt,
    hasLogin: employee.hasLogin,
    phone: employee.phone,
    avatarVersion: employee.avatarUpdatedAt?.getTime() ?? null,
    createdAt: employee.createdAt.toISOString(),
  };
}

export interface SalesGoalDto {
  /** YYYY-MM */
  month: string;
  targetCents: number;
  updatedAt: string;
}

export function toSalesGoalDto(goal: SalesGoal): SalesGoalDto {
  return { month: goal.month.slice(0, 7), targetCents: goal.targetCents, updatedAt: goal.updatedAt.toISOString() };
}
