import type { Sale, SaleItem, SaleStatus } from '../domain/sale.js';
import type { SaleSummary } from '../domain/sale-repository.js';

export interface SaleSummaryDto {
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

export interface SaleDetailsDto extends SaleSummaryDto {
  commissionRate: number;
  items: SaleItem[];
  cancelledAt: string | null;
  cancelledBy: string | null;
  cancelReason: string | null;
}

export function toSaleSummaryDto(summary: SaleSummary): SaleSummaryDto {
  return { ...summary, createdAt: summary.createdAt.toISOString() };
}

export function toSaleDetailsDto(sale: Sale): SaleDetailsDto {
  return {
    id: sale.id,
    employeeId: sale.employeeId,
    sellerName: sale.sellerName,
    createdBy: sale.createdBy,
    customerName: sale.customerName,
    status: sale.status,
    totalCents: sale.totalCents,
    commissionRate: sale.commissionRate,
    commissionCents: sale.commissionCents,
    itemsCount: sale.items.length,
    items: sale.items.map((item) => ({ ...item })),
    createdAt: sale.createdAt.toISOString(),
    cancelledAt: sale.cancelledAt?.toISOString() ?? null,
    cancelledBy: sale.cancelledBy,
    cancelReason: sale.cancelReason,
  };
}
