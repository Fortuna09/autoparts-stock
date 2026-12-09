import { HttpErrorResponse, type HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from './auth.service';

/**
 * - `withCredentials`: envia o cookie de sessão mesmo se front e API estiverem em origens diferentes.
 * - 401 fora das rotas de auth = sessão expirou: limpa o estado e volta para o login.
 */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  return next(request.clone({ withCredentials: true })).pipe(
    catchError((error: unknown) => {
      const isAuthEndpoint = request.url.includes('/auth/');
      // Só é "sessão expirada" se havia sessão: o visitante da loja pública não leva esse aviso.
      if (error instanceof HttpErrorResponse && error.status === 401 && !isAuthEndpoint && auth.isAuthenticated()) {
        auth.clearSession();
        void router.navigate(['/login'], { queryParams: { expired: true } });
      }
      return throwError(() => error);
    }),
  );
};
