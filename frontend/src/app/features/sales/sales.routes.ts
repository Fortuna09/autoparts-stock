import type { Routes } from '@angular/router';

export const SALES_ROUTES: Routes = [
  {
    path: 'new',
    title: 'Nova venda · AutoParts',
    loadComponent: () => import('./sale-form-page').then((m) => m.SaleFormPage),
  },
];
