import { inject } from '@angular/core';
import type { Routes } from '@angular/router';
import { adminGuard, authGuard, guestGuard } from '@core/auth/auth.guards';
import { AuthService } from '@core/auth/auth.service';
import { Shell } from '@core/layout/shell/shell';

/**
 * Cada feature é carregada sob demanda (lazy loading): o bundle inicial fica pequeno e
 * cada área (estoque, vendas, relatórios) poderia, no futuro, virar um micro-frontend.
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
    path: '',
    component: Shell,
    canActivate: [authGuard],
    children: [
      {
        path: '',
        pathMatch: 'full',
        redirectTo: () => (inject(AuthService).isAdmin() ? 'dashboard' : 'products'),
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
