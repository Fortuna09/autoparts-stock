import { NotFoundError } from '../../../../shared/domain/errors.js';
import type { UpdateProductProps } from '../../domain/product.js';
import type { ProductRepository } from '../../domain/product-repository.js';
import { toProductDto, type ProductDto } from '../inventory-dtos.js';

export class UpdateProductUseCase {
  constructor(private readonly products: ProductRepository) {}

  async execute(productId: string, changes: UpdateProductProps): Promise<ProductDto> {
    const product = await this.products.findById(productId);
    if (!product) throw new NotFoundError('Produto');

    product.update(changes);
    // Compatibilidade primeiro: modelo inexistente falha antes de gravar o resto.
    if (changes.vehicleSlugs !== undefined) {
      await this.products.replaceVehicleFitments(product.id, product.vehicleSlugs);
    }
    await this.products.update(product);

    return toProductDto(product, { includeCost: true });
  }
}
