import { createPage, type Page, type PageQuery } from '../../../../shared/application/pagination.js';
import { NotFoundError } from '../../../../shared/domain/errors.js';
import type { ProductRepository, StockMovementRepository } from '../../domain/product-repository.js';
import { toStockMovementDto, type StockMovementDto } from '../inventory-dtos.js';

export class ListStockMovementsUseCase {
  constructor(
    private readonly products: ProductRepository,
    private readonly movements: StockMovementRepository,
  ) {}

  async execute(productId: string, query: PageQuery): Promise<Page<StockMovementDto>> {
    if (!(await this.products.findById(productId))) throw new NotFoundError('Produto');

    const { items, total } = await this.movements.listByProduct(productId, query);
    return createPage(items.map(toStockMovementDto), total, query);
  }
}
