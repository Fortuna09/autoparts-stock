import { inject } from '@angular/core';
import type { Routes } from '@angular/router';
import { adminGuard, authGuard, guestGuard, sellerMatch, storefrontGuard } from '@core/auth/auth.guards';
import { AuthService } from '@core/auth/auth.service';
import { BRAND } from '@core/brand';
import { Shell } from '@core/layout/shell/shell';

/**
 * Três áreas com layouts diferentes, cada uma carregada sob demanda (lazy loading):
 * - /store: loja online (StoreShell) — vitrine PÚBLICA; comprar, pedidos e perfil pedem login de cliente;
 * - balcão do VENDEDOR (SellerShell, topo enxuto com Nova venda, Produtos e o ícone do perfil);
 * - gestão do ADMIN (Shell, menu lateral).
 * Vendedor e admin usam as mesmas URLs (/sales/new, /products...): o `canMatch` escolhe o
 * layout e as telas pelo perfil, e quem não é vendedor segue para a rota seguinte (a do admin).
 */
export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    title: `Entrar · ${BRAND.name}`,
    loadComponent: () => import('@features/auth/login-page/login-page').then((m) => m.LoginPage),
  },
  {
    path: 'register',
    canActivate: [guestGuard],
    title: `Criar conta · ${BRAND.name}`,
    loadComponent: () => import('@features/auth/register-page/register-page').then((m) => m.RegisterPage),
  },
  {
    // Cada perfil tem a sua página inicial (cliente → loja, admin → dashboard, vendedor → nova venda).
    path: '',
    pathMatch: 'full',
    redirectTo: () => inject(AuthService).homeUrl(),
  },
  {
    path: 'store',
    canActivate: [storefrontGuard],
    loadChildren: () => import('@features/store/store.routes').then((m) => m.STORE_ROUTES),
  },
  {
    path: '',
    canMatch: [sellerMatch],
    loadComponent: () => import('@features/counter/seller-shell/seller-shell').then((m) => m.SellerShell),
    loadChildren: () => import('@features/counter/counter.routes').then((m) => m.COUNTER_ROUTES),
  },
  {
    path: '',
    component: Shell,
    canActivate: [authGuard, adminGuard],
    children: [
      {
        path: 'dashboard',
        title: 'Dashboard · AutoParts',
        loadComponent: () => import('@features/reports/dashboard-page/dashboard-page').then((m) => m.DashboardPage),
      },
      {
        path: 'reports/commissions',
        title: 'Comissões · AutoParts',
        loadComponent: () =>
          import('@features/reports/commission-report-page/commission-report-page').then((m) => m.CommissionReportPage),
      },
      {
        path: 'products',
        loadChildren: () => import('@features/inventory/inventory.routes').then((m) => m.INVENTORY_ROUTES),
      },
      {
        path: 'sales',
        loadChildren: () => import('@features/sales/sales.routes').then((m) => m.SALES_ROUTES),
      },
      {
        path: 'employees',
        loadChildren: () => import('@features/employees/employees.routes').then((m) => m.EMPLOYEES_ROUTES),
      },
      {
        path: 'users',
        title: 'Usuários · AutoParts',
        loadComponent: () => import('@features/users/user-list-page/user-list-page').then((m) => m.UserListPage),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
