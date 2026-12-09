import type { HttpModule } from '../../app.js';
import type { TokenService } from '../../shared/application/ports/token-service.js';
import type { Database } from '../../shared/infra/database/database.js';
import type { AuthGuards } from '../../shared/infra/http/auth-guards.js';
import { CustomerDirectory } from './application/customer-directory.js';
import { SellerAccounts } from './application/seller-accounts.js';
import { AuthenticateUserUseCase } from './application/use-cases/authenticate-user.js';
import { ChangePasswordUseCase } from './application/use-cases/change-password.js';
import { GetUserProfileUseCase } from './application/use-cases/get-user-profile.js';
import { ListUsersUseCase } from './application/use-cases/list-users.js';
import { RegisterCustomerAtCounterUseCase } from './application/use-cases/register-customer-at-counter.js';
import { RegisterUserUseCase } from './application/use-cases/register-user.js';
import { UpdateUserUseCase } from './application/use-cases/update-user.js';
import { createAuthRouter } from './infra/http/auth-routes.js';
import { createCustomersRouter } from './infra/http/customers-routes.js';
import { createUsersRouter } from './infra/http/users-routes.js';
import { PgUserRepository } from './infra/persistence/pg-user-repository.js';
import { RandomPasswordGenerator } from './infra/security/random-password-generator.js';
import { ScryptPasswordHasher } from './infra/security/scrypt-password-hasher.js';

export interface IdentityModuleDeps {
  db: Database;
  tokens: TokenService;
  guards: AuthGuards;
  allowPublicSignup: boolean;
  secureCookies: boolean;
}

export interface IdentityModule {
  http: HttpModule[];
  /** API pública para outros módulos (vendas vincula a venda à conta do cliente). */
  customerDirectory: CustomerDirectory;
  /** API pública para funcionários: cria/ativa o login de vendedor. */
  sellerAccounts: SellerAccounts;
}

/**
 * Fábrica do módulo: monta repositórios, casos de uso e rotas.
 * Para virar um microserviço, basta este módulo ganhar o seu próprio main.ts.
 */
export function createIdentityModule(deps: IdentityModuleDeps): IdentityModule {
  const users = new PgUserRepository(deps.db);
  const hasher = new ScryptPasswordHasher();

  const registerUser = new RegisterUserUseCase(users, hasher);
  const registerCustomerAtCounter = new RegisterCustomerAtCounterUseCase(registerUser, new RandomPasswordGenerator());
  const authenticateUser = new AuthenticateUserUseCase(users, hasher, deps.tokens);
  const getUserProfile = new GetUserProfileUseCase(users);
  const changePassword = new ChangePasswordUseCase(users, hasher);
  const listUsers = new ListUsersUseCase(users);
  const updateUser = new UpdateUserUseCase(users);

  return {
    customerDirectory: new CustomerDirectory(users),
    sellerAccounts: new SellerAccounts(users, registerUser),
    http: [
      {
        basePath: '/users',
        router: createUsersRouter({ listUsers, registerUser, updateUser, guards: deps.guards }),
      },
      {
        basePath: '/customers',
        router: createCustomersRouter({ listUsers, registerCustomerAtCounter, guards: deps.guards }),
      },
      {
        basePath: '/auth',
        router: createAuthRouter({
          registerUser,
          authenticateUser,
          getUserProfile,
          changePassword,
          guards: deps.guards,
          allowPublicSignup: deps.allowPublicSignup,
          secureCookies: deps.secureCookies,
          sessionTtlMs: deps.tokens.ttlMs,
        }),
      },
    ],
  };
}
