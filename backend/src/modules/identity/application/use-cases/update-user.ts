import type { UserRole } from '../../../../shared/domain/auth.js';
import { BusinessRuleError, NotFoundError } from '../../../../shared/domain/errors.js';
import type { UserRepository } from '../../domain/user-repository.js';
import { toUserDto, type UserDto } from '../user-dto.js';

export interface UpdateUserInput {
  actorId: string;
  userId: string;
  name?: string;
  role?: UserRole;
  active?: boolean;
}

export class UpdateUserUseCase {
  constructor(private readonly users: UserRepository) {}

  async execute(input: UpdateUserInput): Promise<UserDto> {
    const user = await this.users.findById(input.userId);
    if (!user) throw new NotFoundError('Usuário');

    // Regra de negócio: um admin não pode "se trancar para fora" do sistema.
    const isSelf = input.actorId === input.userId;
    if (isSelf && input.role !== undefined && input.role !== user.role) {
      throw new BusinessRuleError('Você não pode alterar o seu próprio perfil de acesso.');
    }
    if (isSelf && input.active === false) {
      throw new BusinessRuleError('Você não pode desativar o seu próprio usuário.');
    }
    // O login de vendedor é amarrado ao cadastro de funcionário (comissão): não se cria nem se
    // desfaz trocando o perfil aqui, senão sobraria vendedor sem funcionário ou funcionário sem login.
    const changesRole = input.role !== undefined && input.role !== user.role;
    if (changesRole && (input.role === 'SELLER' || user.role === 'SELLER')) {
      throw new BusinessRuleError('O perfil de vendedor é gerenciado pelo cadastro de funcionários.');
    }

    if (input.name !== undefined) user.rename(input.name);
    if (input.role !== undefined) user.changeRole(input.role);
    if (input.active === true) user.activate();
    if (input.active === false) user.deactivate();

    await this.users.update(user);
    return toUserDto(user);
  }
}
