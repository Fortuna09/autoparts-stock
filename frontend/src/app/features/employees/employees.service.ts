import { HttpClient, httpResource } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API_URL, type Page } from '@core/api/api.models';
import { toQueryParams } from '@core/api/query-params';
import type {
  CreateEmployeePayload,
  Employee,
  EmployeeFilters,
  SalesGoal,
  UpdateEmployeePayload,
} from './employee.models';

@Injectable({ providedIn: 'root' })
export class EmployeesService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${API_URL}/employees`;

  listResource(filters: () => EmployeeFilters) {
    return httpResource<Page<Employee>>(() => ({ url: this.baseUrl, params: toQueryParams(filters()) }));
  }

  /**
   * Vendedores ativos — formulário de venda e filtros, SÓ para o admin (a API recusa a lista
   * para vendedores: um vendedor não vê dados dos colegas). `enabled` evita a chamada.
   */
  activeSellersResource(enabled: () => boolean = () => true) {
    return httpResource<Page<Employee>>(() => (enabled() ? { url: this.baseUrl, params: { pageSize: 100 } } : undefined));
  }

  employeeResource(id: () => string | undefined) {
    return httpResource<Employee>(() => {
      const employeeId = id();
      return employeeId ? `${this.baseUrl}/${employeeId}` : undefined;
    });
  }

  /** Cadastro de funcionário do vendedor logado (perfil e tela de venda). */
  meResource(enabled: () => boolean) {
    return httpResource<Employee>(() => (enabled() ? `${this.baseUrl}/me` : undefined));
  }

  /** Mesmo cadastro, como Promise: usado pelo SellerProfileState (ícone + Meu perfil). */
  getMe(): Promise<Employee> {
    return firstValueFrom(this.http.get<Employee>(`${this.baseUrl}/me`));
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

  // ---------- Perfil do vendedor logado ----------

  updateMyContact(phone: string | null): Promise<Employee> {
    return firstValueFrom(this.http.patch<Employee>(`${this.baseUrl}/me`, { phone }));
  }

  /** A foto vai como binário puro: o próprio File já carrega o Content-Type (image/png...). */
  uploadMyAvatar(file: File): Promise<Employee> {
    return firstValueFrom(
      this.http.put<Employee>(`${this.baseUrl}/me/avatar`, file, { headers: { 'Content-Type': file.type } }),
    );
  }

  removeMyAvatar(): Promise<Employee> {
    return firstValueFrom(this.http.delete<Employee>(`${this.baseUrl}/me/avatar`));
  }

  // ---------- Metas (admin) ----------

  goalsResource(id: () => string | undefined) {
    return httpResource<SalesGoal[]>(() => {
      const employeeId = id();
      return employeeId ? `${this.baseUrl}/${employeeId}/goals` : undefined;
    });
  }

  /** `targetCents` null remove a meta do mês. Devolve a lista atualizada. */
  setGoal(id: string, month: string, targetCents: number | null): Promise<SalesGoal[]> {
    return firstValueFrom(this.http.put<SalesGoal[]>(`${this.baseUrl}/${id}/goals/${month}`, { targetCents }));
  }
}

/** URL da foto com a versão no fim: trocar a foto muda a URL e o navegador busca a nova. */
export function avatarUrl(employee: Pick<Employee, 'id' | 'avatarVersion'>): string | null {
  return employee.avatarVersion ? `${API_URL}/employees/${employee.id}/avatar?v=${employee.avatarVersion}` : null;
}
