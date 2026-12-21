import { Component, ElementRef, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { BRAND } from '@core/brand';
import { Avatar } from '@shared/components/avatar/avatar';
import { CustomerProfileState } from '../customer-profile.state';
import { StoreTheme, type StoreThemeMode } from '../store-theme.service';

/**
 * Ícone da conta no cabeçalho da loja, ao lado do carrinho. Junta tudo que NÃO é comprar:
 * - cliente: Meu perfil, Meus pedidos, Aparência (claro/escuro) e Sair;
 * - visitante: Entrar, Criar conta e Aparência.
 */
@Component({
  selector: 'app-account-menu',
  imports: [RouterLink, Avatar],
  templateUrl: './account-menu.html',
  styleUrl: './account-menu.css',
  host: {
    // Fecha ao clicar fora do menu ou ao apertar Esc.
    '(document:click)': 'onDocumentClick($event)',
    '(document:keydown.escape)': 'open.set(false)',
  },
})
export class AccountMenu {
  protected readonly auth = inject(AuthService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly profile = inject(CustomerProfileState);
  protected readonly theme = inject(StoreTheme);

  protected readonly brand = BRAND;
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

  protected setTheme(mode: StoreThemeMode, button: HTMLElement): void {
    this.theme.set(mode, button);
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
