import type { AuthenticatedUser } from '../../domain/auth.js';

export interface TokenService {
  /** Tempo de vida do token, usado também como validade do cookie. */
  readonly ttlMs: number;
  sign(user: AuthenticatedUser): Promise<string>;
  /** Lança UnauthorizedError se o token for inválido ou estiver expirado. */
  verify(token: string): Promise<AuthenticatedUser>;
}
