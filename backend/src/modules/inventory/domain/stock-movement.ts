import { randomUUID } from 'node:crypto';

export const STOCK_MOVEMENT_TYPES = ['IN', 'OUT', 'SALE', 'SALE_CANCEL'] as const;
export type StockMovementType = (typeof STOCK_MOVEMENT_TYPES)[number];

/**
 * Registro imutável (append-only) de cada alteração de estoque.
 * O saldo do produto é a "foto" atual; as movimentações são o "filme" que explica como ele chegou lá.
 */
export interface StockMovement {
  readonly id: string;
  readonly productId: string;
  readonly type: StockMovementType;
  /** Delta com sinal: positivo = entrada, negativo = saída. */
  readonly quantity: number;
  readonly balanceAfter: number;
  readonly reason: string | null;
  readonly referenceId: string | null;
  readonly userId: string | null;
  readonly createdAt: Date;
}

export interface RecordMovementProps {
  productId: string;
  type: StockMovementType;
  quantity: number;
  balanceAfter: number;
  reason?: string | null;
  referenceId?: string | null;
  userId?: string | null;
}

export function recordStockMovement(props: RecordMovementProps): StockMovement {
  return Object.freeze({
    id: randomUUID(),
    productId: props.productId,
    type: props.type,
    quantity: props.quantity,
    balanceAfter: props.balanceAfter,
    reason: props.reason?.trim() || null,
    referenceId: props.referenceId ?? null,
    userId: props.userId ?? null,
    createdAt: new Date(),
  });
}
