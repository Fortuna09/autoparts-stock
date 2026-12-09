import type { Routes } from '@angular/router';

/**
 * Loja online do cliente: layout próprio (StoreShell) e páginas carregadas sob demanda.
 * A vitrine de produtos é a página inicial; perfil, pedidos e carrinho saem do menu do ícone.
 */
export const STORE_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./store-shell/store-shell').then((m) => m.StoreShell),
    children: [
      {
        path: '',
        title: 'Loja · AutoParts',
        loadComponent: () => import('./catalog-page/catalog-page').then((m) => m.CatalogPage),
      },
      {
        path: 'cart',
        title: 'Carrinho · AutoParts',
        loadComponent: () => import('./cart-page/cart-page').then((m) => m.CartPage),
      },
      {
        path: 'orders',
        title: 'Meus pedidos · AutoParts',
        loadComponent: () => import('./orders-page/orders-page').then((m) => m.OrdersPage),
      },
      {
        path: 'orders/:id',
        title: 'Pedido · AutoParts',
        loadComponent: () => import('./order-detail-page/order-detail-page').then((m) => m.OrderDetailPage),
      },
      {
        path: 'profile',
        title: 'Meu perfil · AutoParts',
        loadComponent: () => import('./profile-page/profile-page').then((m) => m.StoreProfilePage),
      },
      // Endereço antigo ("Minha conta") continua funcionando.
      { path: 'account', redirectTo: 'profile' },
    ],
  },
];
