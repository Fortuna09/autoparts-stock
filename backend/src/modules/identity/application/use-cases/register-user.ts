import type { UserRole } from '../../../../shared/domain/auth.js';
import { ConflictError } from '../../../../shared/domain/errors.js';
import { assertStrongPassword } from '../../domain/password-policy.js';
import { normalizeEmail, User } from '../../domain/user.js';
import type { UserRepository } from '../../domain/user-repository.js';
import type { PasswordHasher } from '../ports/password-hasher.js';
import { toUserDto, type UserDto } from '../user-dto.js';

export interface RegisterUserInput {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  /** true quando a senha é temporária (cadastro feito pelo vendedor no balcão). */
  mustChangePassword?: boolean;
}

/**
 * Usado no cadastro público (perfil forçado a CUSTOMER), pelo admin (equipe da loja)
 * e pelo vendedor no balcão (cliente com senha temporária).
 */
export class RegisterUserUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly hasher: PasswordHasher,
  ) {}

  async execute(input: RegisterUserInput): Promise<UserDto> {
    assertStrongPassword(input.password);

    const email = normalizeEmail(input.email);
    if (await this.users.findByEmail(email)) {
      throw new ConflictError('Já existe um usuário com este e-mail.');
    }

    const user = User.create({
      name: input.name,
      email,
      passwordHash: await this.hasher.hash(input.password),
      role: input.role,
      mustChangePassword: input.mustChangePassword ?? false,
    });
    await this.users.create(user);

    return toUserDto(user);
  }
}
