/**
 * Porta que o módulo de funcionários PRECISA do módulo de identidade: criar e
 * ativar/desativar o login do vendedor. Implementada pelo SellerAccounts (identity).
 */
export interface SellerAccountsGateway {
  /** Cria o usuário SELLER e devolve o id dele. */
  createSellerAccount(input: { name: string; email: string; password: string }): Promise<{ id: string }>;
  setAccountActive(userId: string, active: boolean): Promise<void>;
}
