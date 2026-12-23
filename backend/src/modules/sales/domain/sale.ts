import { randomUUID } from 'node:crypto';
import { BusinessRuleError, ValidationError } from '../../../shared/domain/errors.js';

export type SaleStatus = 'COMPLETED' | 'CANCELLED';

/** STORE: venda de balcão (com vendedor e comissão). ONLINE: o cliente finaliza o carrinho na loja. */
export const SALE_CHANNELS = ['STORE', 'ONLINE'] as const;
export type SaleChannel = (typeof SALE_CHANNELS)[number];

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

export interface SaleCustomer {
  id: string;
  name: string;
}

export interface SaleProps {
  id: string;
  channel: SaleChannel;
  /** null nas vendas online: não há vendedor. */
  employeeId: string | null;
  sellerName: string | null;
  createdBy: string;
  /** Conta do cliente (opcional no balcão, obrigatória online). */
  customerId: string | null;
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

type NewItems = Omit<SaleItem, 'subtotalCents'>[];

export interface CreateSaleProps {
  id?: string;
  seller: SaleSeller;
  createdBy: string;
  /** Cliente com conta: o nome vem da conta e tem prioridade sobre `customerName`. */
  customer?: SaleCustomer | null;
  customerName?: string | null;
  items: NewItems;
}

export interface CreateOnlineSaleProps {
  id?: string;
  customer: SaleCustomer;
  items: NewItems;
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

function buildItems(items: NewItems): { items: SaleItem[]; totalCents: number } {
  assertValidSaleItems(items);
  const built = items.map((item) => ({ ...item, subtotalCents: item.unitPriceCents * item.quantity }));
  return { items: built, totalCents: built.reduce((sum, item) => sum + item.subtotalCents, 0) };
}

export class Sale {
  private constructor(private props: SaleProps) {}

  static nextId(): string {
    return randomUUID();
  }

  /** Venda de balcão: registrada pela equipe, com vendedor e comissão. */
  static create(input: CreateSaleProps): Sale {
    const { items, totalCents } = buildItems(input.items);

    return new Sale({
      id: input.id ?? Sale.nextId(),
      channel: 'STORE',
      employeeId: input.seller.id,
      sellerName: input.seller.name,
      createdBy: input.createdBy,
      customerId: input.customer?.id ?? null,
      customerName: input.customer?.name ?? (input.customerName?.trim() || null),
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

  /** Pedido da loja online: o próprio cliente finaliza; sem vendedor, logo sem comissão. */
  static createOnline(input: CreateOnlineSaleProps): Sale {
    const { items, totalCents } = buildItems(input.items);

    return new Sale({
      id: input.id ?? Sale.nextId(),
      channel: 'ONLINE',
      employeeId: null,
      sellerName: null,
      createdBy: input.customer.id,
      customerId: input.customer.id,
      customerName: input.customer.name,
      status: 'COMPLETED',
      items,
      totalCents,
      commissionRate: 0,
      commissionCents: 0,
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
  get channel() { return this.props.channel; }
  get employeeId() { return this.props.employeeId; }
  get sellerName() { return this.props.sellerName; }
  get createdBy() { return this.props.createdBy; }
  get customerId() { return this.props.customerId; }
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

  /** Mesmos produtos e quantidades, em qualquer ordem. */
  hasSameItems(items: { productId: string; quantity: number }[]): boolean {
    const quantities = new Map(items.map((item) => [item.productId, item.quantity]));
    return (
      quantities.size === this.props.items.length &&
      this.props.items.every((item) => quantities.get(item.productId) === item.quantity)
    );
  }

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
