import { createPage, type Page, type PageQuery } from '../../../../shared/application/pagination.js';
import { NotFoundError } from '../../../../shared/domain/errors.js';
import type { Product } from '../../domain/product.js';
import type { ProductRepository } from '../../domain/product-repository.js';

/**
 * Vitrine da loja online: só produtos ativos e só o que o cliente precisa ver.
 * Custo, estoque mínimo e saldo exato são dados internos — o cliente recebe apenas
 * quantas unidades pode colocar no carrinho.
 */
export interface CatalogProductDto {
  id: string;
  sku: string;
  name: string;
  description: string | null;
  category: string;
  brand: string | null;
  priceCents: number;
  available: boolean;
  /** Máximo que cabe num pedido (saldo limitado, para não expor o estoque inteiro). */
  maxQuantity: number;
  /** Versão da imagem ou null: `/api/store/products/:id/image?v=<versão>`. */
  imageVersion: number | null;
  /** Modelos de carro em que serve (slugs); vazio = genérico (qualquer carro). */
  vehicleSlugs: string[];
}

export interface CatalogFilter extends PageQuery {
  search?: string;
  category?: string;
  /** Slug do modelo ("gol") ou "generic" para as peças universais. */
  vehicle?: string;
}

const MAX_PER_ORDER = 10;

function toCatalogDto(product: Product): CatalogProductDto {
  return {
    id: product.id,
    sku: product.sku,
    name: product.name,
    description: product.description,
    category: product.category,
    brand: product.brand,
    priceCents: product.priceCents,
    available: product.stockQuantity > 0,
    maxQuantity: Math.min(product.stockQuantity, MAX_PER_ORDER),
    imageVersion: product.imageUpdatedAt?.getTime() ?? null,
    vehicleSlugs: [...product.vehicleSlugs],
  };
}

export class BrowseCatalogUseCase {
  constructor(private readonly products: ProductRepository) {}

  async list(filter: CatalogFilter): Promise<Page<CatalogProductDto>> {
    const { items, total } = await this.products.list({ ...filter, includeInactive: false });
    return createPage(items.map(toCatalogDto), total, filter);
  }

  async get(id: string): Promise<CatalogProductDto> {
    const product = await this.products.findById(id);
    if (!product || !product.active) throw new NotFoundError('Produto');
    return toCatalogDto(product);
  }

  categories(): Promise<string[]> {
    return this.products.listCategories();
  }
}
