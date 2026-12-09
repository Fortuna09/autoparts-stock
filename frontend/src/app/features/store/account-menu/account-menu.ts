import { Component, ElementRef, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { Avatar } from '@shared/components/avatar/avatar';
import { CentsPipe } from '@shared/pipes/cents.pipe';
import { CartService } from '../cart.service';
import { CustomerProfileState } from '../customer-profile.state';

/**
 * Único ícone do cabeçalho da loja: a foto do cliente (com o total de itens do carrinho)
 * abre um menu com Perfil, Pedidos, Carrinho e Sair.
 */
@Component({
  selector: 'app-account-menu',
  imports: [RouterLink, Avatar, CentsPipe],
  templateUrl: './account-menu.html',
  styleUrl: './account-menu.css',
  host: {
    // Fecha ao clicar fora do menu ou ao apertar Esc.
    '(document:click)': 'onDocumentClick($event)',
    '(document:keydown.escape)': 'open.set(false)',
  },
})
export class AccountMenu {
  private readonly auth = inject(AuthService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly profile = inject(CustomerProfileState);
  protected readonly cart = inject(CartService);

  protected readonly open = signal(false);

  constructor() {
    // Escolheu um destino do menu: fecha ao terminar a navegação.
    inject(Router)
      .events.pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.open.set(false));
  }

  protected toggle(): void {
    this.open.update((value) => !value);
  }

  protected onDocumentClick(event: MouseEvent): void {
    if (this.open() && !this.host.nativeElement.contains(event.target as Node)) {
      this.open.set(false);
    }
  }

  protected logout(): void {
    this.open.set(false);
    void this.auth.logout();
  }
}
