import type { PageQuery } from '../../../shared/application/pagination.js';
import type { Sale, SaleChannel, SaleStatus } from './sale.js';

export interface SaleListFilter extends PageQuery {
  from?: string;
  to?: string;
  employeeId?: string;
  status?: SaleStatus;
  channel?: SaleChannel;
  /** Quando informado, restringe às vendas registradas por este usuário. */
  createdBy?: string;
  /**
   * Visão do vendedor: SOMENTE as vendas em que ele é o vendedor (inclusive as lançadas pelo
   * admin em nome dele). `employeeId: null` (login sem funcionário) não enxerga nenhuma venda.
   */
  sellerScope?: { employeeId: string | null };
  /** Quando informado, restringe às compras deste cliente (ex.: "Meus pedidos" na loja). */
  customerId?: string;
}

/** Modelo de leitura para listagens (sem carregar todos os itens). */
export interface SaleSummary {
  id: string;
  channel: SaleChannel;
  employeeId: string | null;
  sellerName: string | null;
  createdBy: string;
  customerId: string | null;
  customerName: string | null;
  status: SaleStatus;
  totalCents: number;
  commissionCents: number;
  itemsCount: number;
  createdAt: Date;
}

export interface SaleRepository {
  /** `idempotencyKey`: identifica a tentativa de compra; a mesma chave nunca grava duas vendas. */
  create(sale: Sale, idempotencyKey?: string): Promise<void>;
  /**
   * Venda já gravada com esta chave, ou null. Trava a chave até o fim da transação: uma repetição
   * simultânea espera aqui e encontra a venda pronta.
   */
  findByIdempotencyKeyForUpdate(createdBy: string, idempotencyKey: string): Promise<Sale | null>;
  findById(id: string): Promise<Sale | null>;
  /** Trava a venda (FOR UPDATE) — evita cancelamento duplo concorrente. */
  findByIdForUpdate(id: string): Promise<Sale | null>;
  update(sale: Sale): Promise<void>;
  list(filter: SaleListFilter): Promise<{ items: SaleSummary[]; total: number }>;
  /** Compras CONCLUÍDAS de um cliente (online + balcão). */
  customerSummary(customerId: string): Promise<{ ordersCount: number; totalSpentCents: number; lastOrderAt: Date | null }>;
}
