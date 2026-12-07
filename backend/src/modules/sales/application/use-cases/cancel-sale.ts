import type { UnitOfWork } from '../../../../shared/application/ports/unit-of-work.js';
import { NotFoundError } from '../../../../shared/domain/errors.js';
import type { SaleRepository } from '../../domain/sale-repository.js';
import type { InventoryGateway } from '../ports/gateways.js';
import { toSaleDetailsDto, type SaleDetailsDto } from '../sale-dtos.js';

export interface CancelSaleInput {
  saleId: string;
  userId: string;
  reason: string;
}

export class CancelSaleUseCase {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly sales: SaleRepository,
    private readonly inventory: InventoryGateway,
  ) {}

  execute(input: CancelSaleInput): Promise<SaleDetailsDto> {
    return this.uow.run(async () => {
      // FOR UPDATE: se dois admins cancelarem ao mesmo tempo, o segundo espera e
      // então recebe "venda já cancelada" — o estoque nunca é devolvido em dobro.
      const sale = await this.sales.findByIdForUpdate(input.saleId);
      if (!sale) throw new NotFoundError('Venda');

      sale.cancel(input.userId, input.reason);

      await this.inventory.restore(
        sale.items.map((item) => ({ productId: item.productId, quantity: item.quantity })),
        { referenceId: sale.id, userId: input.userId, reason: `Cancelamento da venda ${sale.id.slice(0, 8)}` },
      );
      await this.sales.update(sale);

      return toSaleDetailsDto(sale);
    });
  }
}
