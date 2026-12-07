import { UnauthorizedError } from '../../../../shared/domain/errors.js';
import type { UserRepository } from '../../domain/user-repository.js';
import { toUserDto, type UserDto } from '../user-dto.js';

export class GetUserProfileUseCase {
  constructor(private readonly users: UserRepository) {}

  async execute(userId: string): Promise<UserDto> {
    const user = await this.users.findById(userId);
    // Usuário removido/desativado depois do login perde a sessão na próxima checagem.
    if (!user || !user.active) {
      throw new UnauthorizedError('Sessão inválida.');
    }
    return toUserDto(user);
  }
}
