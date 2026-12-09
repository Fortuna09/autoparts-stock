import type { PageQuery } from '@core/api/api.models';

/** Funcionário = vendedor que recebe comissão. Com login, ele mesmo registra as próprias vendas. */
export interface Employee {
  id: string;
  name: string;
  email: string | null;
  /** Percentual: 5 = 5%. */
  commissionRate: number;
  active: boolean;
  hiredAt: string;
  /** true quando tem login de vendedor (o e-mail é o login). */
  hasLogin: boolean;
  /** Telefone/WhatsApp, mantido pelo próprio vendedor. */
  phone: string | null;
  /** Versão da foto (timestamp) ou null sem foto — ver `avatarUrl()`. */
  avatarVersion: number | null;
  createdAt: string;
}

/** Meta mensal de faturamento, definida pelo admin. */
export interface SalesGoal {
  /** YYYY-MM */
  month: string;
  targetCents: number;
  updatedAt: string;
}

export interface CreateEmployeePayload {
  name: string;
  email: string | null;
  commissionRate: number;
  hiredAt?: string;
  /** Senha inicial do login de vendedor; ausente = funcionário sem acesso ao sistema. */
  password?: string | null;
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
