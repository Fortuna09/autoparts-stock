import { NgTemplateOutlet } from '@angular/common';
import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '@core/auth/auth.service';
import { CentsPipe } from '@shared/pipes/cents.pipe';
import { CartService } from '../cart.service';
import { LoginPromptState } from '../login-prompt/login-prompt.state';

/**
 * Carrinho no cabeçalho da loja, ao lado da conta: ícone com a quantidade e, quando há itens,
 * o total. Para o visitante (que não tem carrinho), abre o popup de entrar/criar conta.
 */
@Component({
  selector: 'app-cart-button',
  imports: [NgTemplateOutlet, RouterLink, RouterLinkActive, CentsPipe],
  templateUrl: './cart-button.html',
  styleUrl: './cart-button.css',
})
export class CartButton {
  protected readonly auth = inject(AuthService);
  protected readonly cart = inject(CartService);
  protected readonly loginPrompt = inject(LoginPromptState);
}
