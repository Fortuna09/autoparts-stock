import { NotFoundError } from '../../../../shared/domain/errors.js';
import type { ProductRepository } from '../../domain/product-repository.js';
import { toProductDto, type ProductDto, type ProductViewOptions } from '../inventory-dtos.js';

export class GetProductUseCase {
  constructor(private readonly products: ProductRepository) {}

  async execute(productId: string, view: ProductViewOptions): Promise<ProductDto> {
    const product = await this.products.findById(productId);
    if (!product) throw new NotFoundError('Produto');
    return toProductDto(product, view);
  }
}
