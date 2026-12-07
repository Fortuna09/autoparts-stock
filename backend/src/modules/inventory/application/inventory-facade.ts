import { BusinessRuleError } from '../../../shared/domain/errors.js';
import type { ProductRepository, StockMovementRepository } from '../domain/product-repository.js';
import { recordStockMovement } from '../domain/stock-movement.js';

export interface StockRequestItem {
  productId: string;
  quantity: number;
}

export interface WithdrawnItem {
  productId: string;
  sku: string;
  productName: string;
  quantity: number;
  /** Preço vem SEMPRE do banco — nunca confiamos no valor enviado pelo cliente. */
  unitPriceCents: number;
}

export interface StockOperationContext {
  referenceId: string;
  userId: string;
  reason: string;
}

function sumByProduct(items: StockRequestItem[]): Map<string, number> {
  const quantities = new Map<string, number>();
  for (const { productId, quantity } of items) {
    quantities.set(productId, (quantities.get(productId) ?? 0) + quantity);
  }
  return quantities;
}

/**
 * API PÚBLICA do módulo de estoque para outros módulos.
 * Os métodos devem rodar dentro de uma transação aberta pelo chamador (UnitOfWork),
 * assim a baixa de estoque e a gravação da venda são atômicas.
 */
export class InventoryFacade {
  constructor(
    private readonly products: ProductRepository,
    private readonly movements: StockMovementRepository,
  ) {}

  async withdraw(items: StockRequestItem[], context: StockOperationContext): Promise<WithdrawnItem[]> {
    const requested = sumByProduct(items);
    const products = await this.products.findManyForUpdate([...requested.keys()]);
    const byId = new Map(products.map((product) => [product.id, product]));

    // Validamos TUDO antes de alterar qualquer coisa, para devolver todos os problemas de uma vez.
    const problems: string[] = [];
    for (const [productId, quantity] of requested) {
      const product = byId.get(productId);
      if (!product) problems.push(`Produto ${productId} não encontrado.`);
      else if (!product.active) problems.push(`"${product.name}" está inativo e não pode ser vendido.`);
      else if (product.stockQuantity < quantity) {
        problems.push(`"${product.name}": disponível ${product.stockQuantity}, solicitado ${quantity}.`);
      }
    }
    if (problems.length > 0) {
      throw new BusinessRuleError('Estoque insuficiente ou produto indisponível.', { problems });
    }

    const withdrawn: WithdrawnItem[] = [];
    for (const [productId, quantity] of requested) {
      const product = byId.get(productId)!;
      product.decreaseStock(quantity);
      await this.products.update(product);
      await this.movements.add(
        recordStockMovement({
          productId,
          type: 'SALE',
          quantity: -quantity,
          balanceAfter: product.stockQuantity,
          reason: context.reason,
          referenceId: context.referenceId,
          userId: context.userId,
        }),
      );
      withdrawn.push({
        productId,
        sku: product.sku,
        productName: product.name,
        quantity,
        unitPriceCents: product.priceCents,
      });
    }
    return withdrawn;
  }

  async restore(items: StockRequestItem[], context: StockOperationContext): Promise<void> {
    const requested = sumByProduct(items);
    const products = await this.products.findManyForUpdate([...requested.keys()]);

    for (const product of products) {
      const quantity = requested.get(product.id)!;
      product.increaseStock(quantity);
      await this.products.update(product);
      await this.movements.add(
        recordStockMovement({
          productId: product.id,
          type: 'SALE_CANCEL',
          quantity,
          balanceAfter: product.stockQuantity,
          reason: context.reason,
          referenceId: context.referenceId,
          userId: context.userId,
        }),
      );
    }
  }
}
