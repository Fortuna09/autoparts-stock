import type { UnitOfWork } from '../../../../shared/application/ports/unit-of-work.js';
import { NotFoundError } from '../../../../shared/domain/errors.js';
import type { ProductRepository, StockMovementRepository } from '../../domain/product-repository.js';
import { recordStockMovement } from '../../domain/stock-movement.js';
import { toProductDto, toStockMovementDto, type ProductDto, type StockMovementDto } from '../inventory-dtos.js';

export interface RegisterStockMovementInput {
  productId: string;
  /** Movimentações manuais. Vendas usam o InventoryFacade. */
  type: 'IN' | 'OUT';
  quantity: number;
  reason: string;
  userId: string;
}

export interface RegisterStockMovementOutput {
  product: ProductDto;
  movement: StockMovementDto;
}

export class RegisterStockMovementUseCase {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly products: ProductRepository,
    private readonly movements: StockMovementRepository,
  ) {}

  execute(input: RegisterStockMovementInput): Promise<RegisterStockMovementOutput> {
    return this.uow.run(async () => {
      // Trava a linha do produto até o fim da transação: nenhuma venda concorrente
      // consegue ler um saldo "velho" enquanto ajustamos o estoque.
      const [product] = await this.products.findManyForUpdate([input.productId]);
      if (!product) throw new NotFoundError('Produto');

      if (input.type === 'IN') product.increaseStock(input.quantity);
      else product.decreaseStock(input.quantity);

      const movement = recordStockMovement({
        productId: product.id,
        type: input.type,
        quantity: input.type === 'IN' ? input.quantity : -input.quantity,
        balanceAfter: product.stockQuantity,
        reason: input.reason,
        userId: input.userId,
      });

      await this.products.update(product);
      await this.movements.add(movement);

      return {
        product: toProductDto(product, { includeCost: true }),
        movement: toStockMovementDto(movement),
      };
    });
  }
}
