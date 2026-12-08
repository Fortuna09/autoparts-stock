import type { UserRepository } from '../domain/user-repository.js';

export interface CustomerInfo {
  id: string;
  name: string;
}

/**
 * API PÚBLICA do módulo de identidade para outros módulos (ex.: vendas vincula a venda à conta
 * do cliente). Assim como o SellerDirectory, nunca expõe o repositório nem a tabela users.
 */
export class CustomerDirectory {
  constructor(private readonly users: UserRepository) {}

  async findActiveCustomer(userId: string): Promise<CustomerInfo | null> {
    const user = await this.users.findById(userId);
    if (!user || !user.active || user.role !== 'CUSTOMER') return null;
    return { id: user.id, name: user.name };
  }
}
