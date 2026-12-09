import { inject } from '@angular/core';
import type { Routes } from '@angular/router';
import { adminGuard, authGuard, customerGuard, guestGuard, sellerGuard, staffGuard } from '@core/auth/auth.guards';
import { AuthService } from '@core/auth/auth.service';
import { Shell } from '@core/layout/shell/shell';

/**
 * Duas áreas com layouts diferentes, cada uma carregada sob demanda (lazy loading):
 * - /store: loja online do CLIENTE (StoreShell, cabeçalho com carrinho);
 * - o resto: gestão para a EQUIPE da loja (Shell, menu lateral) — admin e vendedor.
 */
export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    title: 'Entrar · AutoParts',
    loadComponent: () => import('@features/auth/login-page/login-page').then((m) => m.LoginPage),
  },
  {
    path: 'register',
    canActivate: [guestGuard],
    title: 'Criar conta · AutoParts',
    loadComponent: () => import('@features/auth/register-page/register-page').then((m) => m.RegisterPage),
  },
  {
    // Cada perfil tem a sua página inicial (cliente → loja, admin → dashboard, vendedor → meu perfil).
    path: '',
    pathMatch: 'full',
    redirectTo: () => inject(AuthService).homeUrl(),
  },
  {
    path: 'store',
    canActivate: [authGuard, customerGuard],
    loadChildren: () => import('@features/store/store.routes').then((m) => m.STORE_ROUTES),
  },
  {
    path: '',
    component: Shell,
    canActivate: [authGuard, staffGuard],
    children: [
      {
        path: 'profile',
        canActivate: [sellerGuard],
        title: 'Meu perfil · AutoParts',
        loadComponent: () => import('@features/seller-profile/profile-page/profile-page').then((m) => m.ProfilePage),
      },
      {
        path: 'dashboard',
        canActivate: [adminGuard],
        title: 'Dashboard · AutoParts',
        loadComponent: () => import('@features/reports/dashboard-page/dashboard-page').then((m) => m.DashboardPage),
      },
      {
        path: 'reports/commissions',
        canActivate: [adminGuard],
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
        canActivate: [adminGuard],
        loadChildren: () => import('@features/employees/employees.routes').then((m) => m.EMPLOYEES_ROUTES),
      },
      {
        path: 'users',
        canActivate: [adminGuard],
        title: 'Usuários · AutoParts',
        loadComponent: () => import('@features/users/user-list-page/user-list-page').then((m) => m.UserListPage),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
