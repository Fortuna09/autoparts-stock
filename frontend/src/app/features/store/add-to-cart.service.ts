import { inject, Injectable, signal } from '@angular/core';
import { AuthService } from '@core/auth/auth.service';
import { CartService } from './cart.service';
import { LoginPromptState } from './login-prompt/login-prompt.state';
import type { CatalogProduct } from './store.models';

/**
 * "Quero essa peça", igual na página inicial e na de produtos: o cliente ganha o item no
 * carrinho e um aviso; o visitante vê o popup de entrar/criar conta.
 */
@Injectable({ providedIn: 'root' })
export class AddToCart {
  private readonly auth = inject(AuthService);
  private readonly cart = inject(CartService);
  private readonly loginPrompt = inject(LoginPromptState);
  private readonly noticeState = signal<{ name: string } | null>(null);

  /** Último item adicionado, para o aviso (um objeto novo a cada vez, mesmo repetindo o produto). */
  readonly notice = this.noticeState.asReadonly();

  add(product: CatalogProduct): void {
    if (!this.auth.isAuthenticated()) {
      this.loginPrompt.forProduct(product);
      return;
    }
    this.cart.add(product);
    this.noticeState.set({ name: product.name });
  }

  dismissNotice(): void {
    this.noticeState.set(null);
  }
}
