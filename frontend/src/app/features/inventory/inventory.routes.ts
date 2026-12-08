import type { Routes } from '@angular/router';
import { adminGuard } from '@core/auth/auth.guards';

export const INVENTORY_ROUTES: Routes = [
  {
    path: '',
    title: 'Produtos · AutoParts',
    loadComponent: () => import('./product-list-page/product-list-page').then((m) => m.ProductListPage),
  },
  {
    path: 'new',
    canActivate: [adminGuard],
    title: 'Novo produto · AutoParts',
    loadComponent: () => import('./product-form-page/product-form-page').then((m) => m.ProductFormPage),
  },
  {
    path: ':id/edit',
    canActivate: [adminGuard],
    title: 'Editar produto · AutoParts',
    loadComponent: () => import('./product-form-page/product-form-page').then((m) => m.ProductFormPage),
  },
  {
    path: ':id/stock',
    canActivate: [adminGuard],
    title: 'Movimentação de estoque · AutoParts',
    loadComponent: () => import('./product-stock-page/product-stock-page').then((m) => m.ProductStockPage),
  },
];
