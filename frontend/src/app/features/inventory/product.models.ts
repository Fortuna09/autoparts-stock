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
  /** Modelos de carro em que serve (slugs); vazio = genérico (qualquer carro). */
  vehicleSlugs: string[];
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
  /** Vazio = peça genérica. */
  vehicleSlugs: string[];
}

/** Modelo de carro do catálogo (GET /api/store/vehicles). */
export interface VehicleModel {
  slug: string;
  make: string;
  name: string;
  generation: string | null;
  productCount: number;
}

export interface VehicleList {
  models: VehicleModel[];
  genericCount: number;
  /** Todas as peças ativas (a que serve em vários modelos conta uma vez). */
  totalCount: number;
}

export type UpdateProductPayload = Partial<Omit<CreateProductPayload, 'sku' | 'initialStock'>> & {
  active?: boolean;
};

export interface ProductFilters extends PageQuery {
  search: string;
  category: string;
  lowStock: boolean;
  includeInactive: boolean;
  /** Slug do carro ("gol"), "generic" para as universais ou "" para todas. */
  vehicle?: string;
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
