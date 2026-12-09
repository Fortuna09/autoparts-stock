import type { Routes } from '@angular/router';
import { authGuard } from '@core/auth/auth.guards';

/**
 * Loja online: layout próprio (StoreShell) e páginas carregadas sob demanda.
 * A vitrine é a página inicial e é PÚBLICA; carrinho, pedidos e perfil exigem login
 * (o visitante que tenta comprar vê o popup de entrar/criar conta).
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
        canActivate: [authGuard],
        title: 'Carrinho · AutoParts',
        loadComponent: () => import('./cart-page/cart-page').then((m) => m.CartPage),
      },
      {
        path: 'orders',
        canActivate: [authGuard],
        title: 'Meus pedidos · AutoParts',
        loadComponent: () => import('./orders-page/orders-page').then((m) => m.OrdersPage),
      },
      {
        path: 'orders/:id',
        canActivate: [authGuard],
        title: 'Pedido · AutoParts',
        loadComponent: () => import('./order-detail-page/order-detail-page').then((m) => m.OrderDetailPage),
      },
      {
        path: 'profile',
        canActivate: [authGuard],
        title: 'Meu perfil · AutoParts',
        loadComponent: () => import('./profile-page/profile-page').then((m) => m.StoreProfilePage),
      },
      // Endereço antigo ("Minha conta") continua funcionando.
      { path: 'account', redirectTo: 'profile' },
    ],
  },
];
