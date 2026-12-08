import { BusinessRuleError, NotFoundError, ValidationError } from '../../../../shared/domain/errors.js';
import { assertStrongPassword } from '../../domain/password-policy.js';
import type { UserRepository } from '../../domain/user-repository.js';
import type { PasswordHasher } from '../ports/password-hasher.js';
import { toUserDto, type UserDto } from '../user-dto.js';

export interface ChangePasswordInput {
  userId: string;
  currentPassword: string;
  newPassword: string;
}

/** O próprio usuário troca a senha (ex.: cliente substituindo a senha temporária do balcão). */
export class ChangePasswordUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly hasher: PasswordHasher,
  ) {}

  async execute(input: ChangePasswordInput): Promise<UserDto> {
    const user = await this.users.findById(input.userId);
    if (!user) throw new NotFoundError('Usuário');

    // Exigir a senha atual impede que alguém com a sessão aberta (computador esquecido logado)
    // troque a senha e sequestre a conta.
    if (!(await this.hasher.verify(input.currentPassword, user.passwordHash))) {
      throw new BusinessRuleError('A senha atual está incorreta.');
    }
    assertStrongPassword(input.newPassword);
    if (input.newPassword === input.currentPassword) {
      throw new ValidationError('A nova senha deve ser diferente da atual.');
    }

    user.changePassword(await this.hasher.hash(input.newPassword));
    await this.users.update(user);
    return toUserDto(user);
  }
}
