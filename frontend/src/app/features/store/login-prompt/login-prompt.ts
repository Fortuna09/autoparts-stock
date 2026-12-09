import { Component, effect, ElementRef, inject, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LoginPromptState } from './login-prompt.state';

/**
 * Popup para o VISITANTE que tentou comprar ou abrir o carrinho: leva ao login ou ao cadastro
 * e, na volta, segue de onde parou (o produto vai para o carrinho ou o carrinho abre).
 * Usa o <dialog> nativo: foco preso no popup, Esc fecha e o fundo fica inerte.
 * Fica uma vez só no StoreShell; quem quer abrir usa o LoginPromptState.
 */
@Component({
  selector: 'app-login-prompt',
  imports: [RouterLink],
  templateUrl: './login-prompt.html',
  styleUrl: './login-prompt.css',
})
export class LoginPrompt {
  protected readonly state = inject(LoginPromptState);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  constructor() {
    effect(() => {
      const element = this.dialog().nativeElement;
      const request = this.state.request();
      if (request && !element.open) element.showModal();
      if (!request && element.open) element.close();
    });
  }

  /** Clique no fundo escuro (fora do cartão) também fecha. */
  protected onBackdropClick(event: MouseEvent): void {
    if (event.target === this.dialog().nativeElement) this.dialog().nativeElement.close();
  }
}
