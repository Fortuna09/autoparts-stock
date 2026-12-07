import type { PageQuery } from '../../core/api/api.models';

export interface Employee {
  id: string;
  name: string;
  email: string | null;
  /** Percentual: 5 = 5%. */
  commissionRate: number;
  active: boolean;
  hiredAt: string;
  createdAt: string;
}

export interface CreateEmployeePayload {
  name: string;
  email: string | null;
  commissionRate: number;
  hiredAt?: string;
}

export interface UpdateEmployeePayload {
  name?: string;
  email?: string | null;
  commissionRate?: number;
  active?: boolean;
}

export interface EmployeeFilters extends PageQuery {
  search: string;
  includeInactive: boolean;
}
