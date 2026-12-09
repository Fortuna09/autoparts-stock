import type { PageQuery } from '@core/api/api.models';
import type { SaleChannel, SaleItem, SaleStatus } from '@features/sales/sale.models';

/** Produto como o CLIENTE o vê: sem custo, sem estoque mínimo e sem saldo exato. */
export interface CatalogProduct {
  id: string;
  sku: string;
  name: string;
  description: string | null;
  category: string;
  brand: string | null;
  priceCents: number;
  available: boolean;
  /** Máximo que cabe num pedido. */
  maxQuantity: number;
  /** Versão da foto ou null (sem foto: a loja mostra a ilustração da categoria). */
  imageVersion: number | null;
}

/** Perfil do cliente (GET /api/store/profile). */
export interface CustomerProfile {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  avatarVersion: number | null;
  mustChangePassword: boolean;
  createdAt: string;
}

/** Resumo de compras concluídas (GET /api/store/orders/summary). */
export interface CustomerSummary {
  ordersCount: number;
  totalSpentCents: number;
  averageTicketCents: number;
  lastOrderAt: string | null;
}

export interface CatalogFilters extends PageQuery {
  search: string;
  category: string;
}

/** Item do carrinho (vive só no navegador até o checkout). */
export interface CartLine {
  productId: string;
  sku: string;
  name: string;
  /** Preço exibido ao adicionar. O valor cobrado é sempre recalculado pela API no checkout. */
  priceCents: number;
  quantity: number;
  maxQuantity: number;
}

export const ORDER_STATUS_LABELS: Record<SaleStatus, string> = {
  COMPLETED: 'Confirmado',
  CANCELLED: 'Cancelado',
};

export const ORDER_CHANNEL_LABELS: Record<SaleChannel, string> = {
  ONLINE: 'Compra online',
  STORE: 'Compra na loja física',
};

export interface OrderSummary {
  id: string;
  channel: SaleChannel;
  status: SaleStatus;
  totalCents: number;
  itemsCount: number;
  createdAt: string;
}

export interface OrderDetails extends OrderSummary {
  items: SaleItem[];
  cancelledAt: string | null;
}

export interface PlaceOrderPayload {
  items: Array<{ productId: string; quantity: number }>;
}
