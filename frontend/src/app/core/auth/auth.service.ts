import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { API_URL } from '@core/api/api.models';
import {
  STAFF_ROLES,
  type ChangePasswordPayload,
  type LoginCredentials,
  type LoginResponse,
  type RegisterPayload,
  type User,
} from './auth.models';

/**
 * Estado de autenticação baseado em signals.
 *
 * O token JWT fica num cookie httpOnly que o JavaScript NÃO consegue ler (proteção contra XSS).
 * Por isso o front nunca guarda token: ele só guarda "quem está logado", obtido da API.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly baseUrl = `${API_URL}/auth`;

  private readonly currentUser = signal<User | null>(null);

  readonly user = this.currentUser.asReadonly();
  readonly isAuthenticated = computed(() => this.currentUser() !== null);
  readonly isAdmin = computed(() => this.currentUser()?.role === 'ADMIN');
  readonly isCustomer = computed(() => this.currentUser()?.role === 'CUSTOMER');
  /** Admin ou vendedor: quem usa a área de gestão. */
  readonly isStaff = computed(() => {
    const role = this.currentUser()?.role;
    return role !== undefined && STAFF_ROLES.includes(role);
  });

  /** Executado na inicialização do app: se o cookie ainda for válido, a sessão é restaurada. */
  async restoreSession(): Promise<void> {
    try {
      this.currentUser.set(await firstValueFrom(this.http.get<User>(`${this.baseUrl}/me`)));
    } catch {
      this.currentUser.set(null);
    }
  }

  async login(credentials: LoginCredentials): Promise<User> {
    const response = await firstValueFrom(this.http.post<LoginResponse>(`${this.baseUrl}/login`, credentials));
    this.currentUser.set(response.user);
    return response.user;
  }

  register(payload: RegisterPayload): Promise<User> {
    return firstValueFrom(this.http.post<User>(`${this.baseUrl}/register`, payload));
  }

  async changePassword(payload: ChangePasswordPayload): Promise<User> {
    const user = await firstValueFrom(this.http.patch<User>(`${this.baseUrl}/me/password`, payload));
    this.currentUser.set(user);
    return user;
  }

  /**
   * Página inicial de cada perfil: visitante e cliente vão para a loja (a vitrine é pública),
   * admin para o dashboard e vendedor para o balcão.
   */
  homeUrl(user: User | null = this.currentUser()): string {
    if (!user) return '/store';
    if (user.role === 'CUSTOMER') return '/store';
    return user.role === 'ADMIN' ? '/dashboard' : '/sales/new';
  }

  async logout(): Promise<void> {
    try {
      await firstValueFrom(this.http.post<void>(`${this.baseUrl}/logout`, {}));
    } finally {
      this.clearSession();
      await this.router.navigate(['/login']);
    }
  }

  /** Limpa o estado local (ex.: quando a API responde 401 por sessão expirada). */
  clearSession(): void {
    this.currentUser.set(null);
  }
}
