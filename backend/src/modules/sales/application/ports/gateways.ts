/**
 * Portas que o módulo de vendas PRECISA de outros módulos. Quem consome define o contrato;
 * as implementações (InventoryFacade, SellerDirectory) são injetadas no composition root.
 * Hoje são chamadas em memória; amanhã podem ser clients HTTP/gRPC de outros microserviços.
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

export interface SellerGateway {
  findActiveSeller(employeeId: string): Promise<{ id: string; name: string; commissionRate: number } | null>;
}
