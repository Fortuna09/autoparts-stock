import type { UnitOfWork } from '../../../../shared/application/ports/unit-of-work.js';
import { BusinessRuleError } from '../../../../shared/domain/errors.js';
import { assertValidSaleItems, Sale } from '../../domain/sale.js';
import type { SaleRepository } from '../../domain/sale-repository.js';
import type { CustomerGateway, InventoryGateway, SellerGateway, StockItemRequest } from '../ports/gateways.js';
import { toSaleDetailsDto, type SaleDetailsDto } from '../sale-dtos.js';

export interface CreateSaleInput {
  employeeId: string;
  /** Conta do cliente (ex.: criada pelo vendedor no balcão). */
  customerId?: string | null;
  /** Nome livre, para cliente sem conta. Ignorado quando `customerId` é informado. */
  customerName?: string | null;
  items: StockItemRequest[];
  userId: string;
}

/** Venda de balcão, registrada pela equipe da loja. */
export class CreateSaleUseCase {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly sales: SaleRepository,
    private readonly inventory: InventoryGateway,
    private readonly sellers: SellerGateway,
    private readonly customers: CustomerGateway,
  ) {}

  async execute(input: CreateSaleInput): Promise<SaleDetailsDto> {
    // Falha rápido com dados inválidos, antes de abrir transação e travar linhas.
    assertValidSaleItems(input.items);

    // Tudo ou nada: se faltar estoque de UM item, nenhuma baixa e nenhuma venda são gravadas.
    return this.uow.run(async () => {
      const seller = await this.sellers.findActiveSeller(input.employeeId);
      if (!seller) {
        throw new BusinessRuleError('Vendedor não encontrado ou inativo.');
      }

      const customer = input.customerId ? await this.customers.findActiveCustomer(input.customerId) : null;
      if (input.customerId && !customer) {
        throw new BusinessRuleError('Cliente não encontrado ou inativo.');
      }

      const saleId = Sale.nextId();
      const reserved = await this.inventory.withdraw(input.items, {
        referenceId: saleId,
        userId: input.userId,
        reason: `Venda ${saleId.slice(0, 8)}`,
      });

      const sale = Sale.create({
        id: saleId,
        seller,
        createdBy: input.userId,
        customer,
        customerName: input.customerName ?? null,
        items: reserved,
      });
      await this.sales.create(sale);

      return toSaleDetailsDto(sale);
    });
  }
}
