import { HttpClient, httpResource } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API_URL, type Page } from '@core/api/api.models';
import { toQueryParams } from '@core/api/query-params';
import type { User } from '@core/auth/auth.models';
import type { CounterSignupResult, CreateCustomerPayload, CustomerFilters } from './customer.models';

/** Contas de clientes vistas pelo balcão (admin e vendedor). */
@Injectable({ providedIn: 'root' })
export class CustomersService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${API_URL}/customers`;

  /** `undefined` como filtro = não buscar (ex.: termo de busca curto demais). */
  searchResource(filters: () => CustomerFilters | undefined) {
    return httpResource<Page<User>>(() => {
      const value = filters();
      return value ? { url: this.baseUrl, params: toQueryParams(value) } : undefined;
    });
  }

  create(payload: CreateCustomerPayload): Promise<CounterSignupResult> {
    return firstValueFrom(this.http.post<CounterSignupResult>(this.baseUrl, payload));
  }
}
