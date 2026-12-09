import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { USER_ROLE_LABELS } from '@core/auth/auth.models';
import { AuthService } from '@core/auth/auth.service';

interface NavItem {
  label: string;
  path: string;
}

/** Só o admin usa este layout; o vendedor tem o balcão (SellerShell). */
const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', path: '/dashboard' },
  { label: 'Produtos', path: '/products' },
  { label: 'Nova venda', path: '/sales/new' },
  { label: 'Vendas', path: '/sales' },
  { label: 'Comissões', path: '/reports/commissions' },
  { label: 'Funcionários', path: '/employees' },
  { label: 'Usuários', path: '/users' },
];

/** Layout da gestão (admin): menu lateral + área de conteúdo. */
@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './shell.html',
  styleUrl: './shell.css',
})
export class Shell {
  protected readonly auth = inject(AuthService);
  protected readonly roleLabels = USER_ROLE_LABELS;
  protected readonly navItems = NAV_ITEMS;

  protected logout(): void {
    void this.auth.logout();
  }
}
