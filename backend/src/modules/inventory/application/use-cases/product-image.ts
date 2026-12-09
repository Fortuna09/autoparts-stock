import { NotFoundError } from '../../../../shared/domain/errors.js';
import { createImage, type StoredImage } from '../../../../shared/domain/image.js';
import type { ProductRepository } from '../../domain/product-repository.js';
import { toProductDto, type ProductDto } from '../inventory-dtos.js';

export const PRODUCT_IMAGE_MAX_BYTES = 2 * 1024 * 1024; // 2 MB

/** Porta de persistência da imagem (uma por produto). */
export interface ProductImageStore {
  find(productId: string): Promise<StoredImage | null>;
  save(productId: string, image: StoredImage): Promise<void>;
  remove(productId: string): Promise<void>;
}

/** Imagem do produto: o admin envia/remove; a equipe e a loja online exibem. */
export class ProductImageUseCase {
  constructor(
    private readonly products: ProductRepository,
    private readonly images: ProductImageStore,
  ) {}

  async upload(productId: string, contentType: string, data: Buffer): Promise<ProductDto> {
    await this.ensureProduct(productId);
    await this.images.save(productId, createImage(contentType, data, PRODUCT_IMAGE_MAX_BYTES));
    return toProductDto((await this.products.findById(productId))!, { includeCost: true });
  }

  async remove(productId: string): Promise<ProductDto> {
    await this.ensureProduct(productId);
    await this.images.remove(productId);
    return toProductDto((await this.products.findById(productId))!, { includeCost: true });
  }

  /** `onlyActive`: a loja online não mostra imagem de produto desativado. */
  async get(productId: string, { onlyActive }: { onlyActive: boolean }): Promise<StoredImage> {
    const product = await this.products.findById(productId);
    const image = product && (!onlyActive || product.active) ? await this.images.find(productId) : null;
    if (!image) throw new NotFoundError('Imagem');
    return image;
  }

  private async ensureProduct(productId: string): Promise<void> {
    if (!(await this.products.findById(productId))) throw new NotFoundError('Produto');
  }
}
