import { computed, inject, Injectable, signal } from '@angular/core';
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
  private loadedFor: string | null = null;

  readonly profile = this.state.asReadonly();
  readonly avatarUrl = computed(() => customerAvatarUrl(this.state()));
  /** Nome do perfil (pode ter sido editado) ou, até carregar, o nome da sessão. */
  readonly displayName = computed(() => this.state()?.name ?? this.auth.user()?.name ?? '');

  /** Carrega uma vez por cliente logado (chamado pelo layout da loja). */
  async ensureLoaded(): Promise<void> {
    const userId = this.auth.user()?.id ?? null;
    if (!userId || this.loadedFor === userId) return;
    this.loadedFor = userId;
    try {
      this.state.set(await this.store.getProfile());
    } catch {
      this.loadedFor = null; // tenta de novo na próxima navegação
    }
  }

  set(profile: CustomerProfile): void {
    this.state.set(profile);
  }
}
