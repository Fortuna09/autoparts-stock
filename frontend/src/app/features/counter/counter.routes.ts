import type { Routes } from '@angular/router';

/**
 * Telas do vendedor (filhas do SellerShell). As URLs são as mesmas da gestão do admin —
 * só muda o layout e a tela de cada uma, escolhidos por perfil em app.routes.ts.
 */
export const COUNTER_ROUTES: Routes = [
  {
    path: 'sales/new',
    title: 'Nova venda · AutoParts',
    loadComponent: () => import('./counter-sale-page/counter-sale-page').then((m) => m.CounterSalePage),
  },
  {
    path: 'products',
    title: 'Produtos · AutoParts',
    loadComponent: () => import('./product-search-page/product-search-page').then((m) => m.ProductSearchPage),
  },
  {
    path: 'sales',
    title: 'Minhas vendas · AutoParts',
    loadComponent: () => import('@features/sales/sale-list-page/sale-list-page').then((m) => m.SaleListPage),
  },
  {
    path: 'sales/:id',
    title: 'Detalhes da venda · AutoParts',
    loadComponent: () => import('@features/sales/sale-detail-page/sale-detail-page').then((m) => m.SaleDetailPage),
  },
  {
    path: 'profile',
    title: 'Meu perfil · AutoParts',
    loadComponent: () => import('@features/seller-profile/profile-page/profile-page').then((m) => m.ProfilePage),
  },
];
