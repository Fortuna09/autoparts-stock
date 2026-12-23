import { HttpClient, httpResource } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API_URL, type Page, type PageQuery } from '@core/api/api.models';
import { toQueryParams } from '@core/api/query-params';
import type {
  CatalogFilters,
  CatalogProduct,
  CustomerProfile,
  CustomerSummary,
  OrderDetails,
  OrderSummary,
  PlaceOrderPayload,
  VehicleList,
} from './store.models';

/** API da loja online: catálogo, pedidos e perfil do próprio cliente. */
@Injectable({ providedIn: 'root' })
export class StoreService {
  private readonly http = inject(HttpClient);
  private readonly productsUrl = `${API_URL}/store/products`;
  private readonly ordersUrl = `${API_URL}/store/orders`;
  private readonly profileUrl = `${API_URL}/store/profile`;

  // ---------- Catálogo ----------

  catalogResource(filters: () => CatalogFilters) {
    return httpResource<Page<CatalogProduct>>(() => ({ url: this.productsUrl, params: toQueryParams(filters()) }));
  }

  categoriesResource() {
    return httpResource<string[]>(() => `${this.productsUrl}/categories`, { defaultValue: [] });
  }

  /** Modelos de carro com a contagem de peças (público). */
  vehiclesResource() {
    return httpResource<VehicleList>(() => `${API_URL}/store/vehicles`, {
      defaultValue: { models: [], genericCount: 0, totalCount: 0 },
    });
  }

  /** Um produto da vitrine (ex.: o que o visitante quis comprar antes de entrar). */
  getProduct(id: string): Promise<CatalogProduct> {
    return firstValueFrom(this.http.get<CatalogProduct>(`${this.productsUrl}/${id}`));
  }

  // ---------- Pedidos ----------

  ordersResource(query: () => PageQuery) {
    return httpResource<Page<OrderSummary>>(() => ({ url: this.ordersUrl, params: toQueryParams(query()) }));
  }

  orderResource(id: () => string) {
    return httpResource<OrderDetails>(() => `${this.ordersUrl}/${id()}`);
  }

  summaryResource() {
    return httpResource<CustomerSummary>(() => `${this.ordersUrl}/summary`);
  }

  /** Repetir a mesma `idempotencyKey` devolve o pedido já feito, sem comprar de novo. */
  placeOrder(payload: PlaceOrderPayload, idempotencyKey: string): Promise<OrderDetails> {
    const headers = { 'Idempotency-Key': idempotencyKey };
    return firstValueFrom(this.http.post<OrderDetails>(this.ordersUrl, payload, { headers }));
  }

  // ---------- Perfil ----------

  getProfile(): Promise<CustomerProfile> {
    return firstValueFrom(this.http.get<CustomerProfile>(this.profileUrl));
  }

  updateProfile(changes: { name?: string; phone?: string | null }): Promise<CustomerProfile> {
    return firstValueFrom(this.http.patch<CustomerProfile>(this.profileUrl, changes));
  }

  uploadAvatar(file: File): Promise<CustomerProfile> {
    return firstValueFrom(
      this.http.put<CustomerProfile>(`${this.profileUrl}/avatar`, file, { headers: { 'Content-Type': file.type } }),
    );
  }

  removeAvatar(): Promise<CustomerProfile> {
    return firstValueFrom(this.http.delete<CustomerProfile>(`${this.profileUrl}/avatar`));
  }
}

/** URL da foto do produto na vitrine (com versão para o cache). */
export function catalogImageUrl(product: Pick<CatalogProduct, 'id' | 'imageVersion'>): string | null {
  return product.imageVersion ? `${API_URL}/store/products/${product.id}/image?v=${product.imageVersion}` : null;
}

/** URL da foto do próprio cliente (com versão para o cache). */
export function customerAvatarUrl(profile: Pick<CustomerProfile, 'avatarVersion'> | null): string | null {
  return profile?.avatarVersion ? `${API_URL}/store/profile/avatar?v=${profile.avatarVersion}` : null;
}
