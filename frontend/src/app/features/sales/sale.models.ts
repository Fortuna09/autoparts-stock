import type { PageQuery } from '@core/api/api.models';

export type SaleStatus = 'COMPLETED' | 'CANCELLED';

export const SALE_STATUS_LABELS: Record<SaleStatus, string> = {
  COMPLETED: 'Concluída',
  CANCELLED: 'Cancelada',
};

/** STORE: balcão (com vendedor e comissão). ONLINE: o cliente comprou na loja online. */
export type SaleChannel = 'STORE' | 'ONLINE';

export const SALE_CHANNEL_LABELS: Record<SaleChannel, string> = {
  STORE: 'Balcão',
  ONLINE: 'Loja online',
};

export interface SaleSummary {
  id: string;
  channel: SaleChannel;
  /** null nas vendas online. */
  employeeId: string | null;
  sellerName: string | null;
  createdBy: string;
  customerId: string | null;
  customerName: string | null;
  status: SaleStatus;
  totalCents: number;
  commissionCents: number;
  itemsCount: number;
  createdAt: string;
}

export interface SaleItem {
  productId: string;
  sku: string;
  productName: string;
  quantity: number;
  unitPriceCents: number;
  subtotalCents: number;
}

export interface SaleDetails extends SaleSummary {
  commissionRate: number;
  items: SaleItem[];
  cancelledAt: string | null;
  cancelledBy: string | null;
  cancelReason: string | null;
}

export interface CreateSalePayload {
  /** Só o admin informa; o vendedor logado vende sempre em seu próprio nome. */
  employeeId: string | null;
  /** Conta do cliente; quando informada, o nome vem da conta. */
  customerId: string | null;
  customerName: string | null;
  items: Array<{ productId: string; quantity: number }>;
}

export interface SaleFilters extends PageQuery {
  from: string;
  to: string;
  employeeId: string;
  status: SaleStatus | '';
  channel: SaleChannel | '';
}
