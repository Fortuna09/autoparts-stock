import { Component, ElementRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { SellerProfileState } from '@features/seller-profile/seller-profile.state';
import { Avatar } from '@shared/components/avatar/avatar';

/**
 * Ícone do vendedor no topo do balcão: a foto abre um menu com tudo que não é vender —
 * Meu perfil (meta, desempenho, contato, senha), Minhas vendas e Sair. O nome e o e-mail
 * só aparecem com o menu aberto.
 */
@Component({
  selector: 'app-seller-menu',
  imports: [RouterLink, Avatar],
  templateUrl: './seller-menu.html',
  styleUrl: './seller-menu.css',
  host: {
    // Fecha ao clicar fora do menu ou ao apertar Esc.
    '(document:click)': 'onDocumentClick($event)',
    '(document:keydown.escape)': 'open.set(false)',
  },
})
export class SellerMenu {
  private readonly auth = inject(AuthService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly profile = inject(SellerProfileState);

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
