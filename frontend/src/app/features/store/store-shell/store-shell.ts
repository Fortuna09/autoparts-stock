import { Component, inject } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { AuthService } from '@core/auth/auth.service';
import { AccountMenu } from '../account-menu/account-menu';
import { CartButton } from '../cart-button/cart-button';
import { CustomerProfileState } from '../customer-profile.state';
import { LoginPrompt } from '../login-prompt/login-prompt';
import { StoreTheme } from '../store-theme.service';

/**
 * Layout da loja online (pública). O cabeçalho tem só a marca e dois ícones: o carrinho e a
 * conta (que reúne perfil, pedidos, entrar/criar conta e a aparência claro/escuro).
 * Aplica o tema da loja (`.store-theme` + data-theme) em tudo que está dentro dele e hospeda
 * o popup de login usado pela vitrine e pelo carrinho.
 */
@Component({
  selector: 'app-store-shell',
  imports: [RouterOutlet, RouterLink, AccountMenu, CartButton, LoginPrompt],
  templateUrl: './store-shell.html',
  styleUrl: './store-shell.css',
})
export class StoreShell {
  protected readonly auth = inject(AuthService);
  protected readonly theme = inject(StoreTheme);
  protected readonly year = new Date().getFullYear();

  /** O que a loja garante, correndo no ticker abaixo do cabeçalho. */
  protected readonly tickerItems = [
    'Retirada na loja',
    'Preço de balcão',
    'Estoque conferido no pedido',
    'Histórico em Meus pedidos',
    'Rodas · Suspensão · Freios · Escape',
  ];

  constructor() {
    // Foto e nome do cliente para o ícone do cabeçalho (sem login, não faz nada).
    void inject(CustomerProfileState).ensureLoaded();
  }
}
