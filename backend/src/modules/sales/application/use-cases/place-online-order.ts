import type { UnitOfWork } from '../../../../shared/application/ports/unit-of-work.js';
import { ConflictError, ForbiddenError } from '../../../../shared/domain/errors.js';
import { assertValidSaleItems, Sale } from '../../domain/sale.js';
import type { SaleRepository } from '../../domain/sale-repository.js';
import type { CustomerGateway, InventoryGateway, StockItemRequest } from '../ports/gateways.js';
import { toOrderDetailsDto, type OrderDetailsDto } from '../sale-dtos.js';

export interface PlaceOnlineOrderInput {
  customerId: string;
  items: StockItemRequest[];
  /** Repetir a chave devolve o pedido já feito, sem comprar de novo. */
  idempotencyKey?: string;
}

/**
 * Checkout da loja online: o cliente finaliza o carrinho e o pedido vira uma venda real
 * (canal ONLINE) — mesma baixa de estoque transacional da venda de balcão, sem comissão.
 */
export class PlaceOnlineOrderUseCase {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly sales: SaleRepository,
    private readonly inventory: InventoryGateway,
    private readonly customers: CustomerGateway,
  ) {}

  async execute(input: PlaceOnlineOrderInput): Promise<OrderDetailsDto> {
    assertValidSaleItems(input.items);

    return this.uow.run(async () => {
      const customer = await this.customers.findActiveCustomer(input.customerId);
      if (!customer) {
        throw new ForbiddenError('Apenas clientes com conta ativa podem comprar na loja online.');
      }

      // Antes do estoque: se a primeira tentativa levou a última unidade, a repetição precisa
      // receber esse pedido, e não "estoque insuficiente".
      if (input.idempotencyKey) {
        const placed = await this.sales.findByIdempotencyKeyForUpdate(customer.id, input.idempotencyKey);
        if (placed && !placed.hasSameItems(input.items)) {
          throw new ConflictError('Esta chave já foi usada em um pedido com outros itens.');
        }
        if (placed) return toOrderDetailsDto(placed);
      }

      const saleId = Sale.nextId();
      // O preço vem do estoque, nunca do carrinho do navegador: o cliente não escolhe o preço.
      const reserved = await this.inventory.withdraw(input.items, {
        referenceId: saleId,
        userId: customer.id,
        reason: `Pedido online ${saleId.slice(0, 8)}`,
      });

      const sale = Sale.createOnline({ id: saleId, customer, items: reserved });
      await this.sales.create(sale, input.idempotencyKey);

      return toOrderDetailsDto(sale);
    });
  }
}
