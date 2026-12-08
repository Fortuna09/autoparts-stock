import type { Sale, SaleChannel, SaleItem, SaleStatus } from '../domain/sale.js';
import type { SaleSummary } from '../domain/sale-repository.js';

export interface SaleSummaryDto {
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
  createdAt: string;
}

export interface SaleDetailsDto extends SaleSummaryDto {
  commissionRate: number;
  items: SaleItem[];
  cancelledAt: string | null;
  cancelledBy: string | null;
  cancelReason: string | null;
}

/**
 * Visão do CLIENTE sobre a própria compra: sem dados internos da loja
 * (vendedor, comissão, quem cancelou).
 */
export interface OrderSummaryDto {
  id: string;
  channel: SaleChannel;
  status: SaleStatus;
  totalCents: number;
  itemsCount: number;
  createdAt: string;
}

export interface OrderDetailsDto extends OrderSummaryDto {
  items: Pick<SaleItem, 'productId' | 'sku' | 'productName' | 'quantity' | 'unitPriceCents' | 'subtotalCents'>[];
  cancelledAt: string | null;
}

export function toSaleSummaryDto(summary: SaleSummary): SaleSummaryDto {
  return { ...summary, createdAt: summary.createdAt.toISOString() };
}

export function toSaleDetailsDto(sale: Sale): SaleDetailsDto {
  return {
    id: sale.id,
    channel: sale.channel,
    employeeId: sale.employeeId,
    sellerName: sale.sellerName,
    createdBy: sale.createdBy,
    customerId: sale.customerId,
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

export function toOrderSummaryDto(summary: SaleSummary): OrderSummaryDto {
  return {
    id: summary.id,
    channel: summary.channel,
    status: summary.status,
    totalCents: summary.totalCents,
    itemsCount: summary.itemsCount,
    createdAt: summary.createdAt.toISOString(),
  };
}

export function toOrderDetailsDto(sale: Sale): OrderDetailsDto {
  return {
    id: sale.id,
    channel: sale.channel,
    status: sale.status,
    totalCents: sale.totalCents,
    itemsCount: sale.items.length,
    items: sale.items.map((item) => ({ ...item })),
    createdAt: sale.createdAt.toISOString(),
    cancelledAt: sale.cancelledAt?.toISOString() ?? null,
  };
}
