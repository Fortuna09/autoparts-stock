import { randomUUID } from 'node:crypto';
import type { AuthenticatedUser, UserRole } from '../../../shared/domain/auth.js';
import { ValidationError } from '../../../shared/domain/errors.js';

export interface UserProps {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  active: boolean;
  /** Senha temporária (definida pelo balcão): o usuário deve trocá-la no próximo acesso. */
  mustChangePassword: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateUserProps {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  mustChangePassword?: boolean;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeName(name: string): string {
  const normalized = name.trim();
  if (normalized.length < 2 || normalized.length > 120) {
    throw new ValidationError('O nome deve ter entre 2 e 120 caracteres.');
  }
  return normalized;
}

export function normalizeEmail(email: string): string {
  const normalized = email.trim().toLowerCase();
  if (!EMAIL_REGEX.test(normalized) || normalized.length > 160) {
    throw new ValidationError('E-mail inválido.');
  }
  return normalized;
}

/**
 * Entidade de domínio: guarda estado + regras. Não sabe nada de banco ou HTTP.
 * O construtor é privado: só se cria um User válido via `create` (novo) ou `restore` (do banco).
 */
export class User {
  private constructor(private props: UserProps) {}

  static create(input: CreateUserProps): User {
    const now = new Date();
    return new User({
      id: randomUUID(),
      name: normalizeName(input.name),
      email: normalizeEmail(input.email),
      passwordHash: input.passwordHash,
      role: input.role,
      active: true,
      mustChangePassword: input.mustChangePassword ?? false,
      createdAt: now,
      updatedAt: now,
    });
  }

  static restore(props: UserProps): User {
    return new User({ ...props });
  }

  get id() { return this.props.id; }
  get name() { return this.props.name; }
  get email() { return this.props.email; }
  get passwordHash() { return this.props.passwordHash; }
  get role() { return this.props.role; }
  get active() { return this.props.active; }
  get mustChangePassword() { return this.props.mustChangePassword; }
  get createdAt() { return this.props.createdAt; }
  get updatedAt() { return this.props.updatedAt; }

  get isAdmin(): boolean {
    return this.props.role === 'ADMIN';
  }

  /** Troca a senha (já com hash) e encerra a pendência de senha temporária. */
  changePassword(passwordHash: string): void {
    this.props.passwordHash = passwordHash;
    this.props.mustChangePassword = false;
    this.touch();
  }

  rename(name: string): void {
    this.props.name = normalizeName(name);
    this.touch();
  }

  changeRole(role: UserRole): void {
    this.props.role = role;
    this.touch();
  }

  activate(): void {
    this.props.active = true;
    this.touch();
  }

  deactivate(): void {
    this.props.active = false;
    this.touch();
  }

  toAuthenticatedUser(): AuthenticatedUser {
    return { id: this.id, name: this.name, email: this.email, role: this.role };
  }

  private touch(): void {
    this.props.updatedAt = new Date();
  }
}
