import { Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { USER_ROLE_LABELS, type UserRole } from '@core/auth/auth.models';
import { AuthService } from '@core/auth/auth.service';

interface NavItem {
  label: string;
  path: string;
  /** Perfis que veem o item. */
  roles: UserRole[];
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', path: '/dashboard', roles: ['ADMIN'] },
  { label: 'Meu perfil', path: '/profile', roles: ['SELLER'] },
  { label: 'Produtos', path: '/products', roles: ['ADMIN', 'SELLER'] },
  { label: 'Nova venda', path: '/sales/new', roles: ['ADMIN', 'SELLER'] },
  { label: 'Vendas', path: '/sales', roles: ['ADMIN', 'SELLER'] },
  { label: 'Comissões', path: '/reports/commissions', roles: ['ADMIN'] },
  { label: 'Funcionários', path: '/employees', roles: ['ADMIN'] },
  { label: 'Usuários', path: '/users', roles: ['ADMIN'] },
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

  protected readonly navItems = computed(() => {
    const role = this.auth.user()?.role;
    return NAV_ITEMS.filter((item) => role !== undefined && item.roles.includes(role));
  });

  protected logout(): void {
    void this.auth.logout();
  }
}
