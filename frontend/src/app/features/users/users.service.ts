import { HttpClient, httpResource } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { API_URL, type Page } from '../../core/api/api.models';
import { toQueryParams } from '../../core/api/query-params';
import type { User } from '../../core/auth/auth.models';
import type { CreateUserPayload, UpdateUserPayload, UserFilters } from './user.models';

@Injectable({ providedIn: 'root' })
export class UsersService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${API_URL}/users`;

  listResource(filters: () => UserFilters) {
    return httpResource<Page<User>>(() => ({ url: this.baseUrl, params: toQueryParams(filters()) }));
  }

  create(payload: CreateUserPayload): Promise<User> {
    return firstValueFrom(this.http.post<User>(this.baseUrl, payload));
  }

  update(id: string, payload: UpdateUserPayload): Promise<User> {
    return firstValueFrom(this.http.patch<User>(`${this.baseUrl}/${id}`, payload));
  }
}
