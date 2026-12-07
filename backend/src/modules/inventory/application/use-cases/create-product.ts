import type { UnitOfWork } from '../../../../shared/application/ports/unit-of-work.js';
import { ConflictError } from '../../../../shared/domain/errors.js';
import { normalizeSku, Product, type CreateProductProps } from '../../domain/product.js';
import type { ProductRepository, StockMovementRepository } from '../../domain/product-repository.js';
import { recordStockMovement } from '../../domain/stock-movement.js';
import { toProductDto, type ProductDto } from '../inventory-dtos.js';

export interface CreateProductInput extends CreateProductProps {
  userId: string;
}

export class CreateProductUseCase {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly products: ProductRepository,
    private readonly movements: StockMovementRepository,
  ) {}

  async execute({ userId, ...input }: CreateProductInput): Promise<ProductDto> {
    if (await this.products.findBySku(normalizeSku(input.sku))) {
      throw new ConflictError('Já existe um produto com este SKU.');
    }

    const product = Product.create(input);

    // Produto + movimentação de estoque inicial são gravados juntos ou nenhum dos dois.
    await this.uow.run(async () => {
      await this.products.create(product);
      if (product.stockQuantity > 0) {
        await this.movements.add(
          recordStockMovement({
            productId: product.id,
            type: 'IN',
            quantity: product.stockQuantity,
            balanceAfter: product.stockQuantity,
            reason: 'Estoque inicial',
            userId,
          }),
        );
      }
    });

    return toProductDto(product, { includeCost: true });
  }
}
