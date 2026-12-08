import { Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { USER_ROLE_LABELS } from '@core/auth/auth.models';
import { AuthService } from '@core/auth/auth.service';

interface NavItem {
  label: string;
  path: string;
  adminOnly: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', path: '/dashboard', adminOnly: true },
  { label: 'Produtos', path: '/products', adminOnly: false },
  { label: 'Nova venda', path: '/sales/new', adminOnly: false },
  { label: 'Vendas', path: '/sales', adminOnly: false },
  { label: 'Comissões', path: '/reports/commissions', adminOnly: true },
  { label: 'Funcionários', path: '/employees', adminOnly: true },
  { label: 'Usuários', path: '/users', adminOnly: true },
];

/** Layout autenticado: menu lateral filtrado pelo perfil + área de conteúdo. */
@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './shell.html',
  styleUrl: './shell.css',
})
export class Shell {
  protected readonly auth = inject(AuthService);
  protected readonly roleLabels = USER_ROLE_LABELS;

  protected readonly navItems = computed(() =>
    NAV_ITEMS.filter((item) => !item.adminOnly || this.auth.isAdmin()),
  );

  protected logout(): void {
    void this.auth.logout();
  }
}
