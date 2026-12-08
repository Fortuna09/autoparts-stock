import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '@core/auth/auth.service';
import { CentsPipe } from '@shared/pipes/cents.pipe';
import { CartService } from '../cart.service';

/** Layout da loja online: cabeçalho com navegação e carrinho, sem o menu lateral da gestão. */
@Component({
  selector: 'app-store-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, CentsPipe],
  templateUrl: './store-shell.html',
  styleUrl: './store-shell.css',
})
export class StoreShell {
  protected readonly auth = inject(AuthService);
  protected readonly cart = inject(CartService);
  protected readonly year = new Date().getFullYear();

  protected logout(): void {
    void this.auth.logout();
  }
}
