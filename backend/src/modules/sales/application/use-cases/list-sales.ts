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
    // Regra de visibilidade: o vendedor só enxerga as próprias vendas; o admin vê todas.
    let scopedFilter: SaleListFilter = filter;
    if (viewer.role !== 'ADMIN') {
      const own = await this.sellers.findActiveSellerByUserId(viewer.id);
      scopedFilter = { ...filter, sellerScope: { userId: viewer.id, employeeId: own?.id ?? null } };
    }

    const { items, total } = await this.sales.list(scopedFilter);
    return createPage(items.map(toSaleSummaryDto), total, scopedFilter);
  }
}
