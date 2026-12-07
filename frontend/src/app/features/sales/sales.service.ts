import { HttpClient, httpResource } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API_URL, type Page } from '../../core/api/api.models';
import { toQueryParams } from '../../core/api/query-params';
import type { CreateSalePayload, SaleDetails, SaleFilters, SaleSummary } from './sale.models';

@Injectable({ providedIn: 'root' })
export class SalesService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${API_URL}/sales`;

  listResource(filters: () => SaleFilters) {
    return httpResource<Page<SaleSummary>>(() => ({ url: this.baseUrl, params: toQueryParams(filters()) }));
  }

  saleResource(id: () => string) {
    return httpResource<SaleDetails>(() => `${this.baseUrl}/${id()}`);
  }

  create(payload: CreateSalePayload): Promise<SaleDetails> {
    return firstValueFrom(this.http.post<SaleDetails>(this.baseUrl, payload));
  }

  cancel(id: string, reason: string): Promise<SaleDetails> {
    return firstValueFrom(this.http.post<SaleDetails>(`${this.baseUrl}/${id}/cancel`, { reason }));
  }
}
