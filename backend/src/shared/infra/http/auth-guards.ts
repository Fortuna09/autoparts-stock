import type { Request, RequestHandler } from 'express';
import type { TokenService } from '../../application/ports/token-service.js';
import type { AuthenticatedUser, UserRole } from '../../domain/auth.js';
import { ForbiddenError, UnauthorizedError } from '../../domain/errors.js';

export const ACCESS_TOKEN_COOKIE = 'access_token';

export interface AuthGuards {
  /** Exige um token válido e popula `req.user`. */
  authenticate: RequestHandler;
  /** Exige que o usuário autenticado tenha um dos perfis informados. */
  authorize: (...roles: UserRole[]) => RequestHandler;
}

function extractToken(req: Request): string | undefined {
  // 1) Cookie httpOnly (navegador) — JavaScript do front nunca enxerga o token.
  const fromCookie: unknown = req.cookies?.[ACCESS_TOKEN_COOKIE];
  if (typeof fromCookie === 'string' && fromCookie.length > 0) return fromCookie;

  // 2) Header Authorization (ferramentas como Postman ou, no futuro, outros microserviços).
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) return header.slice('Bearer '.length);

  return undefined;
}

export function createAuthGuards(tokens: TokenService): AuthGuards {
  const authenticate: RequestHandler = async (req, _res, next) => {
    const token = extractToken(req);
    if (!token) throw new UnauthorizedError();
    req.user = await tokens.verify(token);
    next();
  };

  const authorize =
    (...roles: UserRole[]): RequestHandler =>
    (req, _res, next) => {
      if (!req.user) throw new UnauthorizedError();
      if (!roles.includes(req.user.role)) throw new ForbiddenError();
      next();
    };

  return { authenticate, authorize };
}

/** Recupera o usuário autenticado em controllers protegidos por `authenticate`. */
export function currentUser(req: Request): AuthenticatedUser {
  if (!req.user) throw new UnauthorizedError();
  return req.user;
}
