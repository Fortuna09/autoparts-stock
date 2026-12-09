import type { AuthenticatedUser } from '../../../shared/domain/auth.js';
import type { UserRepository } from '../domain/user-repository.js';

/**
 * API PÚBLICA do módulo de identidade para os guards HTTP: quem é o usuário da sessão AGORA.
 * Usuário removido ou desativado => null (a requisição recebe 401 e o front volta ao login).
 */
export class SessionUsers {
  constructor(private readonly users: UserRepository) {}

  async findActive(userId: string): Promise<AuthenticatedUser | null> {
    const user = await this.users.findById(userId);
    return user && user.active ? user.toAuthenticatedUser() : null;
  }
}
