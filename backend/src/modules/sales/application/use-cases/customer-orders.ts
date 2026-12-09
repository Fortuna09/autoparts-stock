import { createPage, type Page, type PageQuery } from '../../../../shared/application/pagination.js';
import { NotFoundError } from '../../../../shared/domain/errors.js';
import type { SaleRepository } from '../../domain/sale-repository.js';
import {
  toOrderDetailsDto,
  toOrderSummaryDto,
  type OrderDetailsDto,
  type OrderSummaryDto,
} from '../sale-dtos.js';

export interface CustomerSummaryDto {
  ordersCount: number;
  totalSpentCents: number;
  averageTicketCents: number;
  lastOrderAt: string | null;
}

/**
 * "Meus pedidos" na loja online: o cliente vê TODAS as compras vinculadas à conta dele —
 * as que fez online e as que o vendedor registrou no balcão em nome dele.
 */
export class CustomerOrdersUseCase {
  constructor(private readonly sales: SaleRepository) {}

  async list(customerId: string, query: PageQuery): Promise<Page<OrderSummaryDto>> {
    const filter = { ...query, customerId };
    const { items, total } = await this.sales.list(filter);
    return createPage(items.map(toOrderSummaryDto), total, filter);
  }

  /** Resumo para o perfil do cliente: pedidos concluídos, total gasto e data do último pedido. */
  async summary(customerId: string): Promise<CustomerSummaryDto> {
    const summary = await this.sales.customerSummary(customerId);
    return {
      ordersCount: summary.ordersCount,
      totalSpentCents: summary.totalSpentCents,
      averageTicketCents: summary.ordersCount ? Math.round(summary.totalSpentCents / summary.ordersCount) : 0,
      lastOrderAt: summary.lastOrderAt?.toISOString() ?? null,
    };
  }

  async get(customerId: string, orderId: string): Promise<OrderDetailsDto> {
    const sale = await this.sales.findById(orderId);
    // 404 (e não 403) para pedidos de outros clientes: não revela que o pedido existe.
    if (!sale || sale.customerId !== customerId) {
      throw new NotFoundError('Pedido');
    }
    return toOrderDetailsDto(sale);
  }
}
