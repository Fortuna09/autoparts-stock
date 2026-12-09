import { computed, inject, Injectable, signal } from '@angular/core';
import { getErrorMessage } from '@core/api/api-error';
import { AuthService } from '@core/auth/auth.service';
import type { CustomerProfile } from './store.models';
import { customerAvatarUrl, StoreService } from './store.service';

/**
 * Perfil do cliente compartilhado pela loja: o ícone do cabeçalho (foto) e a página
 * "Meu perfil" leem o MESMO estado — trocar a foto no perfil já atualiza o ícone.
 */
@Injectable({ providedIn: 'root' })
export class CustomerProfileState {
  private readonly store = inject(StoreService);
  private readonly auth = inject(AuthService);

  private readonly state = signal<CustomerProfile | null>(null);
  private readonly errorState = signal<string | null>(null);
  private readonly loadingState = signal(false);
  /** De qual cliente é o perfil guardado (evita mostrar o perfil de outro login). */
  private loadedFor: string | null = null;

  readonly profile = computed(() => {
    const profile = this.state();
    return profile && profile.id === this.auth.user()?.id ? profile : null;
  });
  readonly error = this.errorState.asReadonly();
  readonly loading = this.loadingState.asReadonly();
  readonly avatarUrl = computed(() => customerAvatarUrl(this.profile()));
  /** Nome do perfil (pode ter sido editado) ou, até carregar, o nome da sessão. */
  readonly displayName = computed(() => this.profile()?.name ?? this.auth.user()?.name ?? '');

  /** Carrega uma vez por cliente logado (chamado pelo layout da loja e pela página de perfil). */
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

  set(profile: CustomerProfile): void {
    this.state.set(profile);
  }

  private async load(userId: string): Promise<void> {
    this.loadingState.set(true);
    this.errorState.set(null);
    try {
      this.state.set(await this.store.getProfile());
      this.loadedFor = userId;
    } catch (error) {
      // Sem engolir o erro: a tela mostra a mensagem e o botão de tentar de novo.
      // (Sessão inválida vira 401 na API, e o interceptor já manda para o login.)
      this.loadedFor = null;
      this.errorState.set(getErrorMessage(error, 'Não foi possível carregar seu perfil.'));
    } finally {
      this.loadingState.set(false);
    }
  }
}
