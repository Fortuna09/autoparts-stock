import type { PageQuery } from '../../../shared/application/pagination.js';
import type { Sale, SaleStatus } from './sale.js';

export interface SaleListFilter extends PageQuery {
  from?: string;
  to?: string;
  employeeId?: string;
  status?: SaleStatus;
  /** Quando informado, restringe às vendas registradas por este usuário. */
  createdBy?: string;
}

/** Modelo de leitura para listagens (sem carregar todos os itens). */
export interface SaleSummary {
  id: string;
  employeeId: string;
  sellerName: string;
  createdBy: string;
  customerName: string | null;
  status: SaleStatus;
  totalCents: number;
  commissionCents: number;
  itemsCount: number;
  createdAt: Date;
}

export interface SaleRepository {
  create(sale: Sale): Promise<void>;
  findById(id: string): Promise<Sale | null>;
  /** Trava a venda (FOR UPDATE) — evita cancelamento duplo concorrente. */
  findByIdForUpdate(id: string): Promise<Sale | null>;
  update(sale: Sale): Promise<void>;
  list(filter: SaleListFilter): Promise<{ items: SaleSummary[]; total: number }>;
}
