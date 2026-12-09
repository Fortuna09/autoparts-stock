import { Component, computed, effect, ElementRef, input, output, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { CatalogProduct } from '../store.models';

/**
 * Popup para o VISITANTE que tentou comprar: leva ao login ou ao cadastro e, ao voltar, a loja
 * já põe no carrinho o produto escolhido (via `?comprar=<id>` no returnUrl).
 * Usa o <dialog> nativo: foco preso no popup, Esc fecha e o fundo fica inerte.
 */
@Component({
  selector: 'app-login-prompt',
  imports: [RouterLink],
  templateUrl: './login-prompt.html',
  styleUrl: './login-prompt.css',
})
export class LoginPrompt {
  /** Produto que o visitante quis comprar; null = popup fechado. */
  readonly product = input<CatalogProduct | null>(null);
  readonly closed = output<void>();

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  /** Volta para a vitrine já com o pedido de adicionar este produto. */
  protected readonly returnUrl = computed(() => {
    const product = this.product();
    return product ? `/store?comprar=${product.id}` : '/store';
  });

  constructor() {
    effect(() => {
      const element = this.dialog().nativeElement;
      if (this.product() && !element.open) element.showModal();
      if (!this.product() && element.open) element.close();
    });
  }

  /** Clique no fundo escuro (fora do cartão) também fecha. */
  protected onBackdropClick(event: MouseEvent): void {
    if (event.target === this.dialog().nativeElement) this.dialog().nativeElement.close();
  }
}
