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
    if (!sale || !(await this.canView(sale.employeeId, viewer))) {
      throw new NotFoundError('Venda');
    }
    return toSaleDetailsDto(sale);
  }

  /** Admin vê qualquer venda; o vendedor, só aquelas em que ele é o vendedor. */
  private async canView(saleEmployeeId: string | null, viewer: AuthenticatedUser): Promise<boolean> {
    if (viewer.role === 'ADMIN') return true;
    const own = await this.sellers.findActiveSellerByUserId(viewer.id);
    return own !== null && saleEmployeeId === own.id;
  }
}
