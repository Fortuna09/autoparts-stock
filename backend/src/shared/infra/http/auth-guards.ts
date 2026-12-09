import type { Request, RequestHandler } from 'express';
import type { TokenService } from '../../application/ports/token-service.js';
import type { AuthenticatedUser, UserRole } from '../../domain/auth.js';
import { ForbiddenError, UnauthorizedError } from '../../domain/errors.js';

export const ACCESS_TOKEN_COOKIE = 'access_token';

export interface AuthGuards {
  /** Exige um token válido de um usuário que AINDA existe e está ativo; popula `req.user`. */
  authenticate: RequestHandler;
  /** Exige que o usuário autenticado tenha um dos perfis informados. */
  authorize: (...roles: UserRole[]) => RequestHandler;
}

/**
 * Busca o usuário da sessão no banco (implementada pelo módulo de identidade).
 * Devolve null se ele não existe mais ou foi desativado.
 */
export type SessionUserLookup = (userId: string) => Promise<AuthenticatedUser | null>;

function extractToken(req: Request): string | undefined {
  // 1) Cookie httpOnly (navegador) — JavaScript do front nunca enxerga o token.
  const fromCookie: unknown = req.cookies?.[ACCESS_TOKEN_COOKIE];
  if (typeof fromCookie === 'string' && fromCookie.length > 0) return fromCookie;

  // 2) Header Authorization (ferramentas como Postman ou, no futuro, outros microserviços).
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) return header.slice('Bearer '.length);

  return undefined;
}

export function createAuthGuards(tokens: TokenService, lookupUser: SessionUserLookup): AuthGuards {
  const authenticate: RequestHandler = async (req, _res, next) => {
    const token = extractToken(req);
    if (!token) throw new UnauthorizedError();
    const claims = await tokens.verify(token);

    // O JWT sozinho não basta: um token assinado continua válido até expirar, mesmo que o usuário
    // tenha sido desativado, rebaixado ou removido. Conferir no banco a cada requisição faz a
    // desativação valer na hora e usa o perfil ATUAL (não o que estava no token).
    const user = await lookupUser(claims.id);
    if (!user) throw new UnauthorizedError('Sessão inválida ou expirada.');

    req.user = user;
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
