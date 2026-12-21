import { inject } from '@angular/core';
import { type CanActivateFn, Router, type Routes } from '@angular/router';
import { authGuard } from '@core/auth/auth.guards';
import { BRAND } from '@core/brand';
import { CATALOG_PATH } from './store-location.service';

const title = (page: string) => `${page} · ${BRAND.name}`;

/**
 * Os filtros moravam na página inicial (`/store?carro=gol`, `/store?comprar=<id>`): links já
 * compartilhados seguem para a página de produtos com os mesmos parâmetros.
 */
const legacyCatalogLink: CanActivateFn = (route) => {
  const { queryParams, queryParamMap } = route;
  if (!queryParamMap.has('carro') && !queryParamMap.has('comprar')) return true;
  return inject(Router).createUrlTree([CATALOG_PATH], { queryParams });
};

/**
 * Loja online: layout próprio (StoreShell) e páginas carregadas sob demanda.
 * A página inicial e a de produtos são PÚBLICAS; carrinho, pedidos e perfil exigem login
 * (o visitante que tenta comprar vê o popup de entrar/criar conta).
 */
export const STORE_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./store-shell/store-shell').then((m) => m.StoreShell),
    children: [
      {
        path: '',
        pathMatch: 'full',
        canActivate: [legacyCatalogLink],
        title: `${BRAND.name} · Autopeças e acessórios`,
        loadComponent: () => import('./home-page/home-page').then((m) => m.HomePage),
      },
      {
        path: 'products',
        title: title('Produtos'),
        loadComponent: () => import('./catalog-page/catalog-page').then((m) => m.CatalogPage),
      },
      {
        path: 'cart',
        canActivate: [authGuard],
        title: title('Carrinho'),
        loadComponent: () => import('./cart-page/cart-page').then((m) => m.CartPage),
      },
      {
        path: 'orders',
        canActivate: [authGuard],
        title: title('Meus pedidos'),
        loadComponent: () => import('./orders-page/orders-page').then((m) => m.OrdersPage),
      },
      {
        path: 'orders/:id',
        canActivate: [authGuard],
        title: title('Pedido'),
        loadComponent: () => import('./order-detail-page/order-detail-page').then((m) => m.OrderDetailPage),
      },
      {
        path: 'profile',
        canActivate: [authGuard],
        title: title('Meu perfil'),
        loadComponent: () => import('./profile-page/profile-page').then((m) => m.StoreProfilePage),
      },
      // Endereço antigo ("Minha conta") continua funcionando.
      { path: 'account', redirectTo: 'profile' },
    ],
  },
];
