import { inject } from '@angular/core';
import { Router, type CanActivateFn, type CanMatchFn } from '@angular/router';
import { AuthService } from './auth.service';

/*
 * Os guards são só UX: a API valida o perfil em todas as rotas e é a barreira de verdade.
 * Quem cai numa área que não é a sua volta para a página inicial do próprio perfil.
 */

/** Exige usuário autenticado; senão manda para o login lembrando a URL de destino. */
export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.isAuthenticated() || router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
};

/**
 * Balcão do vendedor. É `canMatch` (não `canActivate`): para quem não é vendedor a rota
 * simplesmente "não existe" e o router tenta a próxima com a mesma URL (a gestão do admin).
 */
export const sellerMatch: CanMatchFn = () => inject(AuthService).user()?.role === 'SELLER';

/** Exige perfil ADMIN (gestão com menu lateral). */
export const adminGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.isAdmin() || inject(Router).parseUrl(auth.homeUrl());
};

/**
 * Loja online: aberta a VISITANTES (vitrine pública) e a clientes. A equipe logada volta para a
 * própria área. Carrinho, pedidos e perfil pedem login à parte (authGuard nas rotas filhas).
 */
export const storefrontGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return !auth.isAuthenticated() || auth.isCustomer() || inject(Router).parseUrl(auth.homeUrl());
};

/** Páginas de login/cadastro só para quem ainda não está logado. */
export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return !auth.isAuthenticated() || inject(Router).parseUrl(auth.homeUrl());
};
