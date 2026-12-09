import type { Employee } from '../domain/employee.js';

export interface EmployeeDto {
  id: string;
  name: string;
  email: string | null;
  commissionRate: number;
  active: boolean;
  hiredAt: string;
  /** true quando o funcionário tem login de vendedor (o e-mail é o login). */
  hasLogin: boolean;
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
    createdAt: employee.createdAt.toISOString(),
  };
}
