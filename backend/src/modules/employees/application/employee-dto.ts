import type { Employee } from '../domain/employee.js';

export interface EmployeeDto {
  id: string;
  name: string;
  email: string | null;
  commissionRate: number;
  active: boolean;
  hiredAt: string;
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
    createdAt: employee.createdAt.toISOString(),
  };
}
