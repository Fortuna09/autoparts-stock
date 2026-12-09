import type { AuthenticatedUser } from '../../../../shared/domain/auth.js';
import { NotFoundError } from '../../../../shared/domain/errors.js';
import type { SaleRepository } from '../../domain/sale-repository.js';
import type { SellerGateway } from '../ports/gateways.js';
import { toSaleDetailsDto, type SaleDetailsDto } from '../sale-dtos.js';

export class GetSaleUseCase {
  constructor(
    private readonly sales: SaleRepository,
    private readonly sellers: SellerGateway,
  ) {}

  async execute(saleId: string, viewer: AuthenticatedUser): Promise<SaleDetailsDto> {
    const sale = await this.sales.findById(saleId);
    // Para quem não pode ver, respondemos 404 (e não 403) para não revelar que a venda existe.
    if (!sale || !(await this.canView(sale, viewer))) {
      throw new NotFoundError('Venda');
    }
    return toSaleDetailsDto(sale);
  }

  private async canView(sale: { createdBy: string; employeeId: string | null }, viewer: AuthenticatedUser) {
    if (viewer.role === 'ADMIN' || sale.createdBy === viewer.id) return true;
    const own = await this.sellers.findActiveSellerByUserId(viewer.id);
    return own !== null && sale.employeeId === own.id;
  }
}
