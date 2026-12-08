/**
 * "Shared kernel": conceitos de identidade que vários módulos precisam conhecer
 * (ex.: o middleware de autorização e o módulo de vendas, que registra quem vendeu).
 *
 * - ADMIN: gestão completa (produtos, funcionários, usuários, relatórios).
 * - SELLER: balcão — registra vendas e cadastra clientes na hora da venda.
 * - CUSTOMER: cliente final — acessa apenas a loja online.
 */
export const USER_ROLES = ['ADMIN', 'SELLER', 'CUSTOMER'] as const;
export type UserRole = (typeof USER_ROLES)[number];

/** Perfis da equipe da loja (acesso ao sistema de gestão). */
export const STAFF_ROLES = ['ADMIN', 'SELLER'] as const satisfies readonly UserRole[];

export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}
