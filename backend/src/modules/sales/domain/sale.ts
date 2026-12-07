import { randomUUID } from 'node:crypto';
import { BusinessRuleError, ValidationError } from '../../../shared/domain/errors.js';

export type SaleStatus = 'COMPLETED' | 'CANCELLED';

export interface SaleItem {
  productId: string;
  sku: string;
  productName: string;
  quantity: number;
  unitPriceCents: number;
  subtotalCents: number;
}

export interface SaleSeller {
  id: string;
  name: string;
  commissionRate: number;
}

export interface SaleProps {
  id: string;
  employeeId: string;
  sellerName: string;
  createdBy: string;
  customerName: string | null;
  status: SaleStatus;
  items: SaleItem[];
  totalCents: number;
  commissionRate: number;
  commissionCents: number;
  createdAt: Date;
  cancelledAt: Date | null;
  cancelledBy: string | null;
  cancelReason: string | null;
}

export interface CreateSaleProps {
  id?: string;
  seller: SaleSeller;
  createdBy: string;
  customerName?: string | null;
  items: Omit<SaleItem, 'subtotalCents'>[];
}

/** Regra de comissão: percentual sobre o total, arredondado para o centavo mais próximo. */
export function calculateCommissionCents(totalCents: number, ratePercent: number): number {
  return Math.round((totalCents * ratePercent) / 100);
}

/** Validação de itens que pode ser usada ANTES de mexer no estoque. */
export function assertValidSaleItems(items: { productId: string; quantity: number }[]): void {
  if (items.length === 0) {
    throw new ValidationError('A venda deve ter ao menos um item.');
  }
  const ids = new Set<string>();
  for (const item of items) {
    if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
      throw new ValidationError('A quantidade de cada item deve ser um inteiro maior que zero.');
    }
    if (ids.has(item.productId)) {
      throw new ValidationError('O mesmo produto foi informado mais de uma vez. Ajuste a quantidade.');
    }
    ids.add(item.productId);
  }
}

export class Sale {
  private constructor(private props: SaleProps) {}

  static nextId(): string {
    return randomUUID();
  }

  static create(input: CreateSaleProps): Sale {
    assertValidSaleItems(input.items);

    const items: SaleItem[] = input.items.map((item) => ({
      ...item,
      subtotalCents: item.unitPriceCents * item.quantity,
    }));
    const totalCents = items.reduce((sum, item) => sum + item.subtotalCents, 0);

    return new Sale({
      id: input.id ?? Sale.nextId(),
      employeeId: input.seller.id,
      sellerName: input.seller.name,
      createdBy: input.createdBy,
      customerName: input.customerName?.trim() || null,
      status: 'COMPLETED',
      items,
      totalCents,
      commissionRate: input.seller.commissionRate,
      commissionCents: calculateCommissionCents(totalCents, input.seller.commissionRate),
      createdAt: new Date(),
      cancelledAt: null,
      cancelledBy: null,
      cancelReason: null,
    });
  }

  static restore(props: SaleProps): Sale {
    return new Sale({ ...props, items: props.items.map((item) => ({ ...item })) });
  }

  get id() { return this.props.id; }
  get employeeId() { return this.props.employeeId; }
  get sellerName() { return this.props.sellerName; }
  get createdBy() { return this.props.createdBy; }
  get customerName() { return this.props.customerName; }
  get status() { return this.props.status; }
  get items(): readonly SaleItem[] { return this.props.items; }
  get totalCents() { return this.props.totalCents; }
  get commissionRate() { return this.props.commissionRate; }
  get commissionCents() { return this.props.commissionCents; }
  get createdAt() { return this.props.createdAt; }
  get cancelledAt() { return this.props.cancelledAt; }
  get cancelledBy() { return this.props.cancelledBy; }
  get cancelReason() { return this.props.cancelReason; }

  cancel(userId: string, reason: string): void {
    if (this.props.status === 'CANCELLED') {
      throw new BusinessRuleError('Esta venda já foi cancelada.');
    }
    const trimmed = reason.trim();
    if (trimmed.length < 3) {
      throw new ValidationError('Informe o motivo do cancelamento.');
    }
    this.props.status = 'CANCELLED';
    this.props.cancelledAt = new Date();
    this.props.cancelledBy = userId;
    this.props.cancelReason = trimmed;
  }
}
