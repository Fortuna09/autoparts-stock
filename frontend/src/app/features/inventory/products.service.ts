import { HttpClient, httpResource } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API_URL, type Page, type PageQuery } from '@core/api/api.models';
import { toQueryParams } from '@core/api/query-params';
import type {
  CreateProductPayload,
  Product,
  ProductFilters,
  StockMovement,
  StockMovementPayload,
  StockMovementResult,
  UpdateProductPayload,
  VehicleList,
} from './product.models';

/**
 * Leituras usam `httpResource` (reativo a signals: refaz a requisição quando os parâmetros mudam).
 * Escritas usam HttpClient + Promise, que combinam com a `submission.action` (async) do Signal Forms.
 * Os métodos *Resource devem ser chamados em contexto de injeção (ex.: inicialização de campo).
 */
@Injectable({ providedIn: 'root' })
export class ProductsService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${API_URL}/products`;

  listResource(filters: () => ProductFilters) {
    return httpResource<Page<Product>>(() => ({ url: this.baseUrl, params: toQueryParams(filters()) }));
  }

  /** Busca por id; se o id for indefinido (ex.: tela de criação), nenhuma requisição é feita. */
  productResource(id: () => string | undefined) {
    return httpResource<Product>(() => {
      const productId = id();
      return productId ? `${this.baseUrl}/${productId}` : undefined;
    });
  }

  categoriesResource() {
    return httpResource<string[]>(() => `${this.baseUrl}/categories`, { defaultValue: [] });
  }

  /** Modelos de carro do catálogo (compatibilidade no cadastro, filtro no balcão). */
  vehiclesResource() {
    return httpResource<VehicleList>(() => `${API_URL}/store/vehicles`, {
      defaultValue: { models: [], genericCount: 0, totalCount: 0 },
    });
  }

  movementsResource(id: () => string, query: () => PageQuery) {
    return httpResource<Page<StockMovement>>(() => ({
      url: `${this.baseUrl}/${id()}/stock-movements`,
      params: toQueryParams(query()),
    }));
  }

  create(payload: CreateProductPayload): Promise<Product> {
    return firstValueFrom(this.http.post<Product>(this.baseUrl, payload));
  }

  update(id: string, payload: UpdateProductPayload): Promise<Product> {
    return firstValueFrom(this.http.put<Product>(`${this.baseUrl}/${id}`, payload));
  }

  registerMovement(id: string, payload: StockMovementPayload): Promise<StockMovementResult> {
    return firstValueFrom(this.http.post<StockMovementResult>(`${this.baseUrl}/${id}/stock-movements`, payload));
  }

  /** A imagem vai como binário puro: o próprio File já carrega o Content-Type. */
  uploadImage(id: string, file: File): Promise<Product> {
    return firstValueFrom(
      this.http.put<Product>(`${this.baseUrl}/${id}/image`, file, { headers: { 'Content-Type': file.type } }),
    );
  }

  removeImage(id: string): Promise<Product> {
    return firstValueFrom(this.http.delete<Product>(`${this.baseUrl}/${id}/image`));
  }
}

/** URL da imagem na gestão, com a versão no fim (trocar a imagem muda a URL e fura o cache). */
export function productImageUrl(product: Pick<Product, 'id' | 'imageVersion'>): string | null {
  return product.imageVersion ? `${API_URL}/products/${product.id}/image?v=${product.imageVersion}` : null;
}
