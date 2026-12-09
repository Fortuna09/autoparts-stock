import { computed, inject, Injectable, signal } from '@angular/core';
import { getErrorMessage } from '@core/api/api-error';
import { AuthService } from '@core/auth/auth.service';
import type { Employee } from '@features/employees/employee.models';
import { avatarUrl, EmployeesService } from '@features/employees/employees.service';

/**
 * Cadastro do vendedor logado compartilhado pelo balcão: o ícone do topo (foto) e a página
 * "Meu perfil" leem o MESMO estado — trocar a foto no perfil já atualiza o ícone.
 */
@Injectable({ providedIn: 'root' })
export class SellerProfileState {
  private readonly employees = inject(EmployeesService);
  private readonly auth = inject(AuthService);

  /** O id do funcionário não é o do login: guardamos de qual usuário é o cadastro. */
  private readonly state = signal<{ userId: string; employee: Employee } | null>(null);
  private readonly errorState = signal<string | null>(null);
  private readonly loadingState = signal(false);
  private loadedFor: string | null = null;

  readonly profile = computed(() => {
    const state = this.state();
    return state && state.userId === this.auth.user()?.id ? state.employee : null;
  });
  readonly error = this.errorState.asReadonly();
  readonly loading = this.loadingState.asReadonly();
  readonly avatarUrl = computed(() => {
    const profile = this.profile();
    return profile ? avatarUrl(profile) : null;
  });
  /** Nome do cadastro ou, até carregar, o nome da sessão. */
  readonly displayName = computed(() => this.profile()?.name ?? this.auth.user()?.name ?? '');

  /** Carrega uma vez por vendedor logado (chamado pelo layout do balcão e pela página de perfil). */
  async ensureLoaded(): Promise<void> {
    const userId = this.auth.user()?.id ?? null;
    if (!userId || this.loadedFor === userId || this.loadingState()) return;
    await this.load(userId);
  }

  /** Tenta de novo após uma falha (botão "Tentar novamente"). */
  async reload(): Promise<void> {
    const userId = this.auth.user()?.id ?? null;
    if (userId) await this.load(userId);
  }

  set(employee: Employee): void {
    const userId = this.auth.user()?.id;
    if (userId) this.state.set({ userId, employee });
  }

  private async load(userId: string): Promise<void> {
    this.loadingState.set(true);
    this.errorState.set(null);
    try {
      this.state.set({ userId, employee: await this.employees.getMe() });
      this.loadedFor = userId;
    } catch (error) {
      // A tela mostra a mensagem e o botão de tentar de novo (sessão inválida já vai para o login).
      this.loadedFor = null;
      this.errorState.set(getErrorMessage(error, 'Seu login não está ligado a um funcionário.'));
    } finally {
      this.loadingState.set(false);
    }
  }
}
