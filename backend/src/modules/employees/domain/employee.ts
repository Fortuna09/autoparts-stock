import { randomUUID } from 'node:crypto';
import { BusinessRuleError, ValidationError } from '../../../shared/domain/errors.js';

export interface EmployeeProps {
  id: string;
  name: string;
  email: string | null;
  /** Percentual de comissão sobre o valor vendido (ex.: 5 = 5%). */
  commissionRate: number;
  active: boolean;
  /** Data de admissão no formato YYYY-MM-DD. */
  hiredAt: string;
  /** Login de vendedor (usuário SELLER) ligado a este funcionário; null = sem acesso ao sistema. */
  userId: string | null;
  /** Telefone/WhatsApp, editado pelo próprio vendedor no perfil. */
  phone: string | null;
  /** Data da foto atual (null = sem foto). Também serve de "versão" para o cache do navegador. */
  avatarUpdatedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateEmployeeProps {
  name: string;
  email?: string | null;
  commissionRate: number;
  hiredAt?: string;
  userId?: string | null;
  phone?: string | null;
}

export type UpdateEmployeeProps = Partial<Pick<EmployeeProps, 'name' | 'email' | 'commissionRate' | 'active'>>;

function normalizeName(name: string): string {
  const value = name.trim();
  if (value.length < 2 || value.length > 120) {
    throw new ValidationError('O nome do funcionário deve ter entre 2 e 120 caracteres.');
  }
  return value;
}

function normalizeEmail(email: string | null | undefined): string | null {
  const value = email?.trim().toLowerCase();
  return value ? value : null;
}

/** Aceita formatos comuns: "(11) 98888-7777", "+55 11 98888 7777", "11988887777". */
export function normalizePhone(phone: string | null | undefined): string | null {
  const value = phone?.trim().replace(/\s+/g, ' ');
  if (!value) return null;
  const digits = value.replace(/\D/g, '');
  if (!/^\+?[\d\s().-]+$/.test(value) || digits.length < 10 || digits.length > 13 || value.length > 20) {
    throw new ValidationError('Telefone inválido. Use DDD + número, ex.: (11) 98888-7777.');
  }
  return value;
}

function assertCommissionRate(rate: number): number {
  if (!Number.isFinite(rate) || rate < 0 || rate > 100) {
    throw new ValidationError('A comissão deve ser um percentual entre 0 e 100.');
  }
  // Duas casas decimais, igual ao NUMERIC(5,2) do banco.
  return Math.round(rate * 100) / 100;
}

export class Employee {
  private constructor(private props: EmployeeProps) {}

  static create(input: CreateEmployeeProps): Employee {
    const now = new Date();
    return new Employee({
      id: randomUUID(),
      name: normalizeName(input.name),
      email: normalizeEmail(input.email),
      commissionRate: assertCommissionRate(input.commissionRate),
      active: true,
      hiredAt: input.hiredAt ?? now.toISOString().slice(0, 10),
      userId: input.userId ?? null,
      phone: normalizePhone(input.phone),
      avatarUpdatedAt: null,
      createdAt: now,
      updatedAt: now,
    });
  }

  static restore(props: EmployeeProps): Employee {
    return new Employee({ ...props });
  }

  get id() { return this.props.id; }
  get name() { return this.props.name; }
  get email() { return this.props.email; }
  get commissionRate() { return this.props.commissionRate; }
  get active() { return this.props.active; }
  get hiredAt() { return this.props.hiredAt; }
  get userId() { return this.props.userId; }
  get hasLogin(): boolean { return this.props.userId !== null; }
  get phone() { return this.props.phone; }
  get avatarUpdatedAt() { return this.props.avatarUpdatedAt; }
  get createdAt() { return this.props.createdAt; }
  get updatedAt() { return this.props.updatedAt; }

  /** Liga o funcionário ao login de vendedor recém-criado. */
  linkLogin(userId: string): void {
    if (this.props.userId) {
      throw new BusinessRuleError('Este funcionário já tem acesso ao sistema.');
    }
    this.props.userId = userId;
    this.props.updatedAt = new Date();
  }

  /** Dados que o PRÓPRIO vendedor edita no perfil (nome, e-mail e comissão são do admin). */
  updateContact(phone: string | null): void {
    this.props.phone = normalizePhone(phone);
    this.props.updatedAt = new Date();
  }

  update(changes: UpdateEmployeeProps): void {
    if (changes.name !== undefined) this.props.name = normalizeName(changes.name);
    if (changes.email !== undefined) {
      const email = normalizeEmail(changes.email);
      // Com login, o e-mail do funcionário É o login do vendedor: mudar só aqui os separaria.
      if (this.hasLogin && email !== this.props.email) {
        throw new BusinessRuleError('O e-mail é o login deste vendedor e não pode ser alterado aqui.');
      }
      this.props.email = email;
    }
    if (changes.commissionRate !== undefined) this.props.commissionRate = assertCommissionRate(changes.commissionRate);
    if (changes.active !== undefined) this.props.active = changes.active;
    this.props.updatedAt = new Date();
  }
}
