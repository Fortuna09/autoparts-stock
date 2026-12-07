import type { TokenService } from '../../../../shared/application/ports/token-service.js';
import { ForbiddenError, UnauthorizedError } from '../../../../shared/domain/errors.js';
import type { UserRepository } from '../../domain/user-repository.js';
import type { PasswordHasher } from '../ports/password-hasher.js';
import { toUserDto, type UserDto } from '../user-dto.js';

export interface AuthenticateUserInput {
  email: string;
  password: string;
}

export interface AuthenticateUserOutput {
  user: UserDto;
  accessToken: string;
  expiresAt: string;
}

const INVALID_CREDENTIALS = 'E-mail ou senha inválidos.';

export class AuthenticateUserUseCase {
  private dummyHash?: Promise<string>;

  constructor(
    private readonly users: UserRepository,
    private readonly hasher: PasswordHasher,
    private readonly tokens: TokenService,
  ) {}

  async execute(input: AuthenticateUserInput): Promise<AuthenticateUserOutput> {
    const user = await this.users.findByEmail(input.email.trim().toLowerCase());

    // Mesmo sem usuário calculamos um hash: o tempo de resposta fica parecido nos dois casos,
    // dificultando descobrir quais e-mails existem na base (user enumeration por timing).
    const hashToCompare = user?.passwordHash ?? (await this.getDummyHash());
    const passwordMatches = await this.hasher.verify(input.password, hashToCompare);

    if (!user || !passwordMatches) {
      throw new UnauthorizedError(INVALID_CREDENTIALS);
    }
    if (!user.active) {
      throw new ForbiddenError('Usuário desativado. Procure um administrador.');
    }

    const accessToken = await this.tokens.sign(user.toAuthenticatedUser());
    return {
      user: toUserDto(user),
      accessToken,
      expiresAt: new Date(Date.now() + this.tokens.ttlMs).toISOString(),
    };
  }

  private getDummyHash(): Promise<string> {
    this.dummyHash ??= this.hasher.hash('dummy-password-for-timing-1');
    return this.dummyHash;
  }
}
