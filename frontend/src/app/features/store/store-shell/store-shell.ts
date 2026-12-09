import { Component, inject } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { AuthService } from '@core/auth/auth.service';
import { AccountMenu } from '../account-menu/account-menu';
import { CustomerProfileState } from '../customer-profile.state';

/**
 * Layout da loja online: cabeçalho enxuto (marca + ícone da conta). Perfil, pedidos e
 * carrinho ficam no menu do ícone; a vitrine de produtos é a página inicial.
 */
@Component({
  selector: 'app-store-shell',
  imports: [RouterOutlet, RouterLink, AccountMenu],
  templateUrl: './store-shell.html',
  styleUrl: './store-shell.css',
})
export class StoreShell {
  protected readonly auth = inject(AuthService);
  protected readonly year = new Date().getFullYear();

  constructor() {
    // Foto e nome do cliente para o ícone do cabeçalho.
    void inject(CustomerProfileState).ensureLoaded();
  }
}
