import type { HttpModule } from '../../app.js';
import type { TokenService } from '../../shared/application/ports/token-service.js';
import type { Database } from '../../shared/infra/database/database.js';
import type { AuthGuards } from '../../shared/infra/http/auth-guards.js';
import { AuthenticateUserUseCase } from './application/use-cases/authenticate-user.js';
import { GetUserProfileUseCase } from './application/use-cases/get-user-profile.js';
import { RegisterUserUseCase } from './application/use-cases/register-user.js';
import { createAuthRouter } from './infra/http/auth-routes.js';
import { PgUserRepository } from './infra/persistence/pg-user-repository.js';
import { ScryptPasswordHasher } from './infra/security/scrypt-password-hasher.js';

export interface IdentityModuleDeps {
  db: Database;
  tokens: TokenService;
  guards: AuthGuards;
  allowPublicSignup: boolean;
  secureCookies: boolean;
}

/**
 * Fábrica do módulo: monta repositórios, casos de uso e rotas.
 * Para virar um microserviço, basta este módulo ganhar o seu próprio main.ts.
 */
export function createIdentityModule(deps: IdentityModuleDeps): HttpModule[] {
  const users = new PgUserRepository(deps.db);
  const hasher = new ScryptPasswordHasher();

  const registerUser = new RegisterUserUseCase(users, hasher);
  const authenticateUser = new AuthenticateUserUseCase(users, hasher, deps.tokens);
  const getUserProfile = new GetUserProfileUseCase(users);

  return [
    {
      basePath: '/auth',
      router: createAuthRouter({
        registerUser,
        authenticateUser,
        getUserProfile,
        guards: deps.guards,
        allowPublicSignup: deps.allowPublicSignup,
        secureCookies: deps.secureCookies,
        sessionTtlMs: deps.tokens.ttlMs,
      }),
    },
  ];
}
