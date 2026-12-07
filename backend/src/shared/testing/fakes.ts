import type { UnitOfWork } from '../application/ports/unit-of-work.js';
import type { TokenService } from '../application/ports/token-service.js';
import type { AuthenticatedUser } from '../domain/auth.js';

/** UnitOfWork de teste: apenas executa o trabalho (sem banco, sem transação real). */
export class FakeUnitOfWork implements UnitOfWork {
  runs = 0;
  run<T>(work: () => Promise<T>): Promise<T> {
    this.runs++;
    return work();
  }
}

export class FakeTokenService implements TokenService {
  readonly ttlMs = 60_000;
  async sign(user: AuthenticatedUser): Promise<string> {
    return `token-for-${user.id}`;
  }
  async verify(): Promise<AuthenticatedUser> {
    throw new Error('not used in tests');
  }
}
