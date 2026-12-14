import type { Product } from '../domain/product.js';
import type { StockMovement, StockMovementType } from '../domain/stock-movement.js';

export interface ProductDto {
  id: string;
  sku: string;
  name: string;
  description: string | null;
  category: string;
  brand: string | null;
  priceCents: number;
  /** Só é exposto para administradores (margem de lucro é informação sensível). */
  costCents?: number;
  stockQuantity: number;
  minStock: number;
  lowStock: boolean;
  active: boolean;
  /** Versão da imagem (timestamp) ou null sem imagem: `/api/products/:id/image?v=<versão>`. */
  imageVersion: number | null;
  /** Modelos de carro em que serve (slugs); vazio = genérico (qualquer carro). */
  vehicleSlugs: string[];
  createdAt: string;
  updatedAt: string;
}

export interface ProductViewOptions {
  includeCost: boolean;
}

export function toProductDto(product: Product, { includeCost }: ProductViewOptions): ProductDto {
  return {
    id: product.id,
    sku: product.sku,
    name: product.name,
    description: product.description,
    category: product.category,
    brand: product.brand,
    priceCents: product.priceCents,
    ...(includeCost ? { costCents: product.costCents } : {}),
    stockQuantity: product.stockQuantity,
    minStock: product.minStock,
    lowStock: product.isLowStock,
    active: product.active,
    imageVersion: product.imageUpdatedAt?.getTime() ?? null,
    vehicleSlugs: [...product.vehicleSlugs],
    createdAt: product.createdAt.toISOString(),
    updatedAt: product.updatedAt.toISOString(),
  };
}

export interface StockMovementDto {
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

export function toStockMovementDto(movement: StockMovement): StockMovementDto {
  return { ...movement, createdAt: movement.createdAt.toISOString() };
}
