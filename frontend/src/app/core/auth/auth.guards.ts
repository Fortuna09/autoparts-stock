import { inject } from '@angular/core';
import { Router, type CanActivateFn } from '@angular/router';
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

/** Área de gestão: somente admin e vendedor. */
export const staffGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.isStaff() || inject(Router).parseUrl(auth.homeUrl());
};

/** Exige perfil SELLER (ex.: "Meu perfil", que é sobre o funcionário ligado ao login). */
export const sellerGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.user()?.role === 'SELLER' || inject(Router).parseUrl(auth.homeUrl());
};

/** Exige perfil ADMIN. */
export const adminGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.isAdmin() || inject(Router).parseUrl(auth.homeUrl());
};

/** Loja online: somente clientes. */
export const customerGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.isCustomer() || inject(Router).parseUrl(auth.homeUrl());
};

/** Páginas de login/cadastro só para quem ainda não está logado. */
export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return !auth.isAuthenticated() || inject(Router).parseUrl(auth.homeUrl());
};
