/**
 * "Shared kernel": conceitos de identidade que vários módulos precisam conhecer
 * (ex.: o middleware de autorização e o módulo de vendas, que registra quem vendeu).
 */
export const USER_ROLES = ['ADMIN', 'STANDARD'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}
