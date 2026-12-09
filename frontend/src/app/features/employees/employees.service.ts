import { HttpClient, httpResource } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API_URL, type Page } from '@core/api/api.models';
import { toQueryParams } from '@core/api/query-params';
import type { CreateEmployeePayload, Employee, EmployeeFilters, UpdateEmployeePayload } from './employee.models';

@Injectable({ providedIn: 'root' })
export class EmployeesService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${API_URL}/employees`;

  listResource(filters: () => EmployeeFilters) {
    return httpResource<Page<Employee>>(() => ({ url: this.baseUrl, params: toQueryParams(filters()) }));
  }

  /** Vendedores ativos — usado no formulário de venda e nos filtros. */
  activeSellersResource() {
    return httpResource<Page<Employee>>(() => ({ url: this.baseUrl, params: { pageSize: 100 } }));
  }

  employeeResource(id: () => string | undefined) {
    return httpResource<Employee>(() => {
      const employeeId = id();
      return employeeId ? `${this.baseUrl}/${employeeId}` : undefined;
    });
  }

  /** Cadastro de funcionário do vendedor logado (nome e comissão na tela de venda). */
  meResource(enabled: () => boolean) {
    return httpResource<Employee>(() => (enabled() ? `${this.baseUrl}/me` : undefined));
  }

  /** Libera o login de vendedor para um funcionário que ainda não tem acesso. */
  grantLogin(id: string, password: string): Promise<Employee> {
    return firstValueFrom(this.http.post<Employee>(`${this.baseUrl}/${id}/login`, { password }));
  }

  create(payload: CreateEmployeePayload): Promise<Employee> {
    return firstValueFrom(this.http.post<Employee>(this.baseUrl, payload));
  }

  update(id: string, payload: UpdateEmployeePayload): Promise<Employee> {
    return firstValueFrom(this.http.put<Employee>(`${this.baseUrl}/${id}`, payload));
  }
}
