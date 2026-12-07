import type { PageQuery } from '../../core/api/api.models';

export type SaleStatus = 'COMPLETED' | 'CANCELLED';

export const SALE_STATUS_LABELS: Record<SaleStatus, string> = {
  COMPLETED: 'Concluída',
  CANCELLED: 'Cancelada',
};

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
  employeeId: string;
  customerName: string | null;
  items: Array<{ productId: string; quantity: number }>;
}

export interface SaleFilters extends PageQuery {
  from: string;
  to: string;
  employeeId: string;
  status: SaleStatus | '';
}
