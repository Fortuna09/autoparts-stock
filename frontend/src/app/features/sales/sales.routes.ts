import type { Routes } from '@angular/router';

export const SALES_ROUTES: Routes = [
  {
    path: '',
    title: 'Vendas · AutoParts',
    loadComponent: () => import('./sale-list-page/sale-list-page').then((m) => m.SaleListPage),
  },
  {
    path: 'new',
    title: 'Nova venda · AutoParts',
    loadComponent: () => import('./sale-form-page/sale-form-page').then((m) => m.SaleFormPage),
  },
  {
    path: ':id',
    title: 'Detalhes da venda · AutoParts',
    loadComponent: () => import('./sale-detail-page/sale-detail-page').then((m) => m.SaleDetailPage),
  },
];
