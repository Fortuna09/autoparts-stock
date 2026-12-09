import { Component, inject } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { AuthService } from '@core/auth/auth.service';
import { AccountMenu } from '../account-menu/account-menu';
import { CustomerProfileState } from '../customer-profile.state';
import { StoreTheme } from '../store-theme.service';

/**
 * Layout da loja online (pública): cabeçalho enxuto com a marca, a troca de tema e — para o
 * cliente — o ícone da conta (perfil, pedidos, carrinho); para o visitante, Entrar/Criar conta.
 * Aplica o tema da loja (`.store-theme` + data-theme) em tudo que está dentro dele.
 */
@Component({
  selector: 'app-store-shell',
  imports: [RouterOutlet, RouterLink, AccountMenu],
  templateUrl: './store-shell.html',
  styleUrl: './store-shell.css',
})
export class StoreShell {
  protected readonly auth = inject(AuthService);
  protected readonly theme = inject(StoreTheme);
  protected readonly year = new Date().getFullYear();

  constructor() {
    // Foto e nome do cliente para o ícone do cabeçalho (sem login, não faz nada).
    void inject(CustomerProfileState).ensureLoaded();
  }
}
