/**
 * - ADMIN: gestão completa da loja.
 * - SELLER: balcão — registra vendas e cadastra clientes na hora da venda.
 * - CUSTOMER: cliente final — acessa somente a loja online.
 */
export type UserRole = 'ADMIN' | 'SELLER' | 'CUSTOMER';

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: 'Administrador',
  SELLER: 'Vendedor',
  CUSTOMER: 'Cliente',
};

/** Perfis da equipe da loja (área de gestão). */
export const STAFF_ROLES: readonly UserRole[] = ['ADMIN', 'SELLER'];

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  active: boolean;
  /** Conta criada no balcão com senha temporária, que deve ser trocada. */
  mustChangePassword: boolean;
  createdAt: string;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}

export interface LoginResponse {
  user: User;
  expiresAt: string;
}
