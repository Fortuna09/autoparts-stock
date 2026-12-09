import type { UnitOfWork } from '../../../../shared/application/ports/unit-of-work.js';
import type { AuthenticatedUser } from '../../../../shared/domain/auth.js';
import { BusinessRuleError, ForbiddenError, ValidationError } from '../../../../shared/domain/errors.js';
import { assertValidSaleItems, Sale } from '../../domain/sale.js';
import type { SaleRepository } from '../../domain/sale-repository.js';
import type {
  CustomerGateway,
  InventoryGateway,
  SellerGateway,
  SellerInfo,
  StockItemRequest,
} from '../ports/gateways.js';
import { toSaleDetailsDto, type SaleDetailsDto } from '../sale-dtos.js';

export interface CreateSaleInput {
  /**
   * Vendedor da venda. O VENDEDOR logado não informa: a venda é sempre dele (vem do login).
   * O ADMIN informa, ao lançar uma venda em nome de um vendedor.
   */
  employeeId?: string | null;
  /** Conta do cliente (ex.: criada pelo vendedor no balcão). */
  customerId?: string | null;
  /** Nome livre, para cliente sem conta. Ignorado quando `customerId` é informado. */
  customerName?: string | null;
  items: StockItemRequest[];
  actor: Pick<AuthenticatedUser, 'id' | 'role'>;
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
      const seller = await this.resolveSeller(input);

      const customer = input.customerId ? await this.customers.findActiveCustomer(input.customerId) : null;
      if (input.customerId && !customer) {
        throw new BusinessRuleError('Cliente não encontrado ou inativo.');
      }

      const saleId = Sale.nextId();
      const reserved = await this.inventory.withdraw(input.items, {
        referenceId: saleId,
        userId: input.actor.id,
        reason: `Venda ${saleId.slice(0, 8)}`,
      });

      const sale = Sale.create({
        id: saleId,
        seller,
        createdBy: input.actor.id,
        customer,
        customerName: input.customerName ?? null,
        items: reserved,
      });
      await this.sales.create(sale);

      return toSaleDetailsDto(sale);
    });
  }

  private async resolveSeller({ actor, employeeId }: CreateSaleInput): Promise<SellerInfo> {
    if (actor.role === 'SELLER') {
      const own = await this.sellers.findActiveSellerByUserId(actor.id);
      if (!own) {
        throw new BusinessRuleError('Seu login não está ligado a um funcionário ativo. Procure um administrador.');
      }
      // Vendedor não lança venda (nem comissão) em nome de outro vendedor.
      if (employeeId && employeeId !== own.id) {
        throw new ForbiddenError('Vendedores só registram vendas em seu próprio nome.');
      }
      return own;
    }

    if (!employeeId) {
      throw new ValidationError('Selecione o vendedor responsável pela venda.');
    }
    const seller = await this.sellers.findActiveSeller(employeeId);
    if (!seller) {
      throw new BusinessRuleError('Vendedor não encontrado ou inativo.');
    }
    return seller;
  }
}
