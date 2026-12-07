import { createPage, type Page } from '../../../../shared/application/pagination.js';
import type { AuthenticatedUser } from '../../../../shared/domain/auth.js';
import type { SaleListFilter, SaleRepository } from '../../domain/sale-repository.js';
import { toSaleSummaryDto, type SaleSummaryDto } from '../sale-dtos.js';

export class ListSalesUseCase {
  constructor(private readonly sales: SaleRepository) {}

  async execute(filter: SaleListFilter, viewer: AuthenticatedUser): Promise<Page<SaleSummaryDto>> {
    // Regra de visibilidade: usuário padrão só enxerga as vendas que ele mesmo registrou.
    const scopedFilter: SaleListFilter = viewer.role === 'ADMIN' ? filter : { ...filter, createdBy: viewer.id };

    const { items, total } = await this.sales.list(scopedFilter);
    return createPage(items.map(toSaleSummaryDto), total, scopedFilter);
  }
}
