import { beforeEach, describe, expect, it } from 'vitest';
import { ForbiddenError, UnauthorizedError } from '../../../../shared/domain/errors.js';
import { FakeTokenService } from '../../../../shared/testing/fakes.js';
import { User } from '../../domain/user.js';
import type { UserRepository } from '../../domain/user-repository.js';
import { ScryptPasswordHasher } from '../../infra/security/scrypt-password-hasher.js';
import { AuthenticateUserUseCase } from './authenticate-user.js';

class InMemoryUserRepository implements UserRepository {
  users = new Map<string, User>();
  async findById(id: string) { return [...this.users.values()].find((u) => u.id === id) ?? null; }
  async findByEmail(email: string) { return this.users.get(email) ?? null; }
  async list() { return { items: [...this.users.values()], total: this.users.size }; }
  async create(user: User) { this.users.set(user.email, user); }
  async update(user: User) { this.users.set(user.email, user); }
}

describe('AuthenticateUserUseCase', () => {
  const hasher = new ScryptPasswordHasher();
  let users: InMemoryUserRepository;
  let useCase: AuthenticateUserUseCase;

  beforeEach(async () => {
    users = new InMemoryUserRepository();
    await users.create(
      User.create({ name: 'Admin', email: 'Admin@Loja.com', passwordHash: await hasher.hash('Senha123'), role: 'ADMIN' }),
    );
    useCase = new AuthenticateUserUseCase(users, hasher, new FakeTokenService());
  });

  it('autentica com e-mail em qualquer caixa e devolve o token', async () => {
    const result = await useCase.execute({ email: ' admin@loja.com ', password: 'Senha123' });
    expect(result.user.role).toBe('ADMIN');
    expect(result.accessToken).toMatch(/^token-for-/);
    expect(result.user).not.toHaveProperty('passwordHash');
  });

  it('usa a mesma mensagem para e-mail inexistente e senha errada', async () => {
    await expect(useCase.execute({ email: 'admin@loja.com', password: 'errada123' })).rejects.toThrow(
      new UnauthorizedError('E-mail ou senha inválidos.'),
    );
    await expect(useCase.execute({ email: 'nao@existe.com', password: 'Senha123' })).rejects.toThrow(
      new UnauthorizedError('E-mail ou senha inválidos.'),
    );
  });

  it('bloqueia usuário desativado', async () => {
    const user = (await users.findByEmail('admin@loja.com'))!;
    user.deactivate();
    await expect(useCase.execute({ email: 'admin@loja.com', password: 'Senha123' })).rejects.toBeInstanceOf(
      ForbiddenError,
    );
  });
});
