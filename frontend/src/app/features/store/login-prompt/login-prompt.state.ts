import { Injectable, signal } from '@angular/core';
import { CATALOG_PATH } from '../store-location.service';
import type { CatalogProduct } from '../store.models';

export interface LoginPromptRequest {
  /** Produto que o visitante quis comprar (null = veio do ícone do carrinho). */
  product: CatalogProduct | null;
  /** Para onde voltar depois do login. */
  returnUrl: string;
}

/**
 * Abre o popup "entre para comprar" de qualquer lugar da loja (card de produto, ícone do
 * carrinho). O popup em si fica uma vez só no StoreShell e lê este estado.
 */
@Injectable({ providedIn: 'root' })
export class LoginPromptState {
  private readonly state = signal<LoginPromptRequest | null>(null);

  readonly request = this.state.asReadonly();

  /** Visitante quis comprar: ao voltar do login, `?comprar=<id>` põe o produto no carrinho. */
  forProduct(product: CatalogProduct): void {
    this.state.set({ product, returnUrl: `${CATALOG_PATH}?comprar=${product.id}` });
  }

  /** Visitante clicou no carrinho. */
  forCart(): void {
    this.state.set({ product: null, returnUrl: '/store/cart' });
  }

  close(): void {
    this.state.set(null);
  }
}
