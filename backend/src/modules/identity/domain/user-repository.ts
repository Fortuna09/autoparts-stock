import type { PageQuery } from '../../../shared/application/pagination.js';
import type { UserRole } from '../../../shared/domain/auth.js';
import type { User } from './user.js';

export interface UserListFilter extends PageQuery {
  search?: string;
  role?: UserRole;
}

/**
 * Porta de persistência definida pelo DOMÍNIO. A implementação (PostgreSQL)
 * fica em infra/ — inversão de dependência: a infra depende do domínio, nunca o contrário.
 */
export interface UserRepository {
  findById(id: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  list(filter: UserListFilter): Promise<{ items: User[]; total: number }>;
  create(user: User): Promise<void>;
  update(user: User): Promise<void>;
}
