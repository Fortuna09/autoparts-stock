/**
 * Portas que o módulo de vendas PRECISA de outros módulos. Quem consome define o contrato;
 * as implementações (InventoryFacade, SellerDirectory, CustomerDirectory) são injetadas no
 * composition root. Hoje são chamadas em memória; amanhã podem ser clients HTTP/gRPC.
 */
export interface StockItemRequest {
  productId: string;
  quantity: number;
}

export interface ReservedItem {
  productId: string;
  sku: string;
  productName: string;
  quantity: number;
  unitPriceCents: number;
}

export interface StockOperationContext {
  referenceId: string;
  userId: string;
  reason: string;
}

export interface InventoryGateway {
  withdraw(items: StockItemRequest[], context: StockOperationContext): Promise<ReservedItem[]>;
  restore(items: StockItemRequest[], context: StockOperationContext): Promise<void>;
}

export interface SellerInfo {
  id: string;
  name: string;
  commissionRate: number;
}

export interface SellerGateway {
  findActiveSeller(employeeId: string): Promise<SellerInfo | null>;
  /** Vendedor (funcionário ativo) ligado ao login de um usuário SELLER. */
  findActiveSellerByUserId(userId: string): Promise<SellerInfo | null>;
}

export interface CustomerGateway {
  findActiveCustomer(userId: string): Promise<{ id: string; name: string } | null>;
}
