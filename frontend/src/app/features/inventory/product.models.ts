import type { PageQuery } from '@core/api/api.models';

export interface Product {
  id: string;
  sku: string;
  name: string;
  description: string | null;
  category: string;
  brand: string | null;
  priceCents: number;
  /** Só vem preenchido para administradores. */
  costCents?: number;
  stockQuantity: number;
  minStock: number;
  lowStock: boolean;
  active: boolean;
  /** Versão da imagem (timestamp) ou null sem foto — ver `productImageUrl()`. */
  imageVersion: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateProductPayload {
  sku: string;
  name: string;
  description: string | null;
  category: string;
  brand: string | null;
  priceCents: number;
  costCents: number;
  minStock: number;
  initialStock: number;
}

export type UpdateProductPayload = Partial<Omit<CreateProductPayload, 'sku' | 'initialStock'>> & {
  active?: boolean;
};

export interface ProductFilters extends PageQuery {
  search: string;
  category: string;
  lowStock: boolean;
  includeInactive: boolean;
}

export type StockMovementType = 'IN' | 'OUT' | 'SALE' | 'SALE_CANCEL';

export const STOCK_MOVEMENT_LABELS: Record<StockMovementType, string> = {
  IN: 'Entrada',
  OUT: 'Saída',
  SALE: 'Venda',
  SALE_CANCEL: 'Estorno de venda',
};

export interface StockMovement {
  id: string;
  productId: string;
  type: StockMovementType;
  quantity: number;
  balanceAfter: number;
  reason: string | null;
  referenceId: string | null;
  userId: string | null;
  createdAt: string;
}

export interface StockMovementPayload {
  type: 'IN' | 'OUT';
  quantity: number;
  reason: string;
}

export interface StockMovementResult {
  product: Product;
  movement: StockMovement;
}
