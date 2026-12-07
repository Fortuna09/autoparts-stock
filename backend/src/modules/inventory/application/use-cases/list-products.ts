import { createPage, type Page } from '../../../../shared/application/pagination.js';
import type { ProductListFilter, ProductRepository } from '../../domain/product-repository.js';
import { toProductDto, type ProductDto, type ProductViewOptions } from '../inventory-dtos.js';

export class ListProductsUseCase {
  constructor(private readonly products: ProductRepository) {}

  async execute(filter: ProductListFilter, view: ProductViewOptions): Promise<Page<ProductDto>> {
    const { items, total } = await this.products.list(filter);
    return createPage(
      items.map((product) => toProductDto(product, view)),
      total,
      filter,
    );
  }

  listCategories(): Promise<string[]> {
    return this.products.listCategories();
  }
}
