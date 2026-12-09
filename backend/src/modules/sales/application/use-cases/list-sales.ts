import { createPage, type Page } from '../../../../shared/application/pagination.js';
import type { AuthenticatedUser } from '../../../../shared/domain/auth.js';
import type { SaleListFilter, SaleRepository } from '../../domain/sale-repository.js';
import type { SellerGateway } from '../ports/gateways.js';
import { toSaleSummaryDto, type SaleSummaryDto } from '../sale-dtos.js';

export class ListSalesUseCase {
  constructor(
    private readonly sales: SaleRepository,
    private readonly sellers: SellerGateway,
  ) {}

  async execute(filter: SaleListFilter, viewer: AuthenticatedUser): Promise<Page<SaleSummaryDto>> {
    // Regra de visibilidade: o admin vê todas; o vendedor SÓ as vendas em que ele é o vendedor —
    // qualquer filtro de vendedor enviado pelo cliente é sobrescrito pelo funcionário do login.
    let scopedFilter: SaleListFilter = filter;
    if (viewer.role !== 'ADMIN') {
      const own = await this.sellers.findActiveSellerByUserId(viewer.id);
      scopedFilter = { ...filter, employeeId: undefined, sellerScope: { employeeId: own?.id ?? null } };
    }

    const { items, total } = await this.sales.list(scopedFilter);
    return createPage(items.map(toSaleSummaryDto), total, scopedFilter);
  }
}
