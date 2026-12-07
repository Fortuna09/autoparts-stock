import type { AuthenticatedUser } from '../../../../shared/domain/auth.js';
import { NotFoundError } from '../../../../shared/domain/errors.js';
import type { SaleRepository } from '../../domain/sale-repository.js';
import { toSaleDetailsDto, type SaleDetailsDto } from '../sale-dtos.js';

export class GetSaleUseCase {
  constructor(private readonly sales: SaleRepository) {}

  async execute(saleId: string, viewer: AuthenticatedUser): Promise<SaleDetailsDto> {
    const sale = await this.sales.findById(saleId);
    // Para quem não pode ver, respondemos 404 (e não 403) para não revelar que a venda existe.
    if (!sale || (viewer.role !== 'ADMIN' && sale.createdBy !== viewer.id)) {
      throw new NotFoundError('Venda');
    }
    return toSaleDetailsDto(sale);
  }
}
