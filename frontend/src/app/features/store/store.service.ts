import { HttpClient, httpResource } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API_URL, type Page, type PageQuery } from '@core/api/api.models';
import { toQueryParams } from '@core/api/query-params';
import type { CatalogFilters, CatalogProduct, OrderDetails, OrderSummary, PlaceOrderPayload } from './store.models';

/** API da loja online: catálogo público (para logados) e pedidos do próprio cliente. */
@Injectable({ providedIn: 'root' })
export class StoreService {
  private readonly http = inject(HttpClient);
  private readonly productsUrl = `${API_URL}/store/products`;
  private readonly ordersUrl = `${API_URL}/store/orders`;

  catalogResource(filters: () => CatalogFilters) {
    return httpResource<Page<CatalogProduct>>(() => ({ url: this.productsUrl, params: toQueryParams(filters()) }));
  }

  categoriesResource() {
    return httpResource<string[]>(() => `${this.productsUrl}/categories`, { defaultValue: [] });
  }

  ordersResource(query: () => PageQuery) {
    return httpResource<Page<OrderSummary>>(() => ({ url: this.ordersUrl, params: toQueryParams(query()) }));
  }

  orderResource(id: () => string) {
    return httpResource<OrderDetails>(() => `${this.ordersUrl}/${id()}`);
  }

  placeOrder(payload: PlaceOrderPayload): Promise<OrderDetails> {
    return firstValueFrom(this.http.post<OrderDetails>(this.ordersUrl, payload));
  }
}
