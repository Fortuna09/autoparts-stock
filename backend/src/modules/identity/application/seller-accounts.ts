import { NotFoundError } from '../../../shared/domain/errors.js';
import type { UserRepository } from '../domain/user-repository.js';
import type { RegisterUserUseCase } from './use-cases/register-user.js';

/**
 * API PÚBLICA do módulo de identidade para o módulo de funcionários: o login de vendedor é
 * sempre criado junto com o cadastro do funcionário — nunca solto na gestão de usuários.
 */
export class SellerAccounts {
  constructor(
    private readonly users: UserRepository,
    private readonly registerUser: RegisterUserUseCase,
  ) {}

  async createSellerAccount(input: { name: string; email: string; password: string }): Promise<{ id: string }> {
    const user = await this.registerUser.execute({ ...input, role: 'SELLER' });
    return { id: user.id };
  }

  async setAccountActive(userId: string, active: boolean): Promise<void> {
    const user = await this.users.findById(userId);
    if (!user) throw new NotFoundError('Usuário');
    if (active) user.activate();
    else user.deactivate();
    await this.users.update(user);
  }
}
