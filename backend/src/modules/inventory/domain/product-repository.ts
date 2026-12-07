import type { PageQuery } from '../../../shared/application/pagination.js';
import type { Product } from './product.js';
import type { StockMovement } from './stock-movement.js';

export interface ProductListFilter extends PageQuery {
  search?: string;
  category?: string;
  lowStock?: boolean;
  includeInactive?: boolean;
}

export interface ProductRepository {
  findById(id: string): Promise<Product | null>;
  findBySku(sku: string): Promise<Product | null>;
  /**
   * Busca e TRAVA as linhas (SELECT ... FOR UPDATE) em ordem de id.
   * Deve ser usado dentro de uma transação (UnitOfWork).
   */
  findManyForUpdate(ids: string[]): Promise<Product[]>;
  list(filter: ProductListFilter): Promise<{ items: Product[]; total: number }>;
  listCategories(): Promise<string[]>;
  create(product: Product): Promise<void>;
  update(product: Product): Promise<void>;
}

export interface StockMovementRepository {
  add(movement: StockMovement): Promise<void>;
  listByProduct(productId: string, query: PageQuery): Promise<{ items: StockMovement[]; total: number }>;
}
