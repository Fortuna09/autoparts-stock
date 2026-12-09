/** Dados extras que o CLIENTE mantém no perfil (fora de `users`, que é só autenticação). */
export interface CustomerProfileData {
  phone: string | null;
  /** Data da foto atual (null = sem foto); é a "versão" da URL da foto. */
  avatarUpdatedAt: Date | null;
}

export interface CustomerProfileRepository {
  find(userId: string): Promise<CustomerProfileData>;
  savePhone(userId: string, phone: string | null): Promise<void>;
}
