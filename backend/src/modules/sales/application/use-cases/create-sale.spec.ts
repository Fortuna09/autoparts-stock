import { beforeEach, describe, expect, it } from 'vitest';
import { BusinessRuleError } from '../../../../shared/domain/errors.js';
import { FakeUnitOfWork } from '../../../../shared/testing/fakes.js';
import type { Sale } from '../../domain/sale.js';
import type { SaleRepository } from '../../domain/sale-repository.js';
import type { CustomerGateway, InventoryGateway, SellerGateway, StockItemRequest } from '../ports/gateways.js';
import { CreateSaleUseCase } from './create-sale.js';

class InMemorySaleRepository implements SaleRepository {
  saved: Sale[] = [];
  async create(sale: Sale) { this.saved.push(sale); }
  async findById() { return null; }
  async findByIdForUpdate() { return null; }
  async update() {}
  async list() { return { items: [], total: 0 }; }
}

/** Estoque fake com preços "do banco" e saldo controlado. */
class FakeInventory implements InventoryGateway {
  constructor(public stock: Record<string, { price: number; qty: number }>) {}
  withdrawCalls: StockItemRequest[][] = [];

  async withdraw(items: StockItemRequest[]) {
    this.withdrawCalls.push(items);
    for (const { productId, quantity } of items) {
      if ((this.stock[productId]?.qty ?? 0) < quantity) {
        throw new BusinessRuleError('Estoque insuficiente ou produto indisponível.');
      }
    }
    return items.map(({ productId, quantity }) => {
      this.stock[productId]!.qty -= quantity;
      return { productId, sku: productId, productName: productId, quantity, unitPriceCents: this.stock[productId]!.price };
    });
  }
  async restore() {}
}

const activeSeller = { id: 'emp-1', name: 'Carlos', commissionRate: 5 };
const sellers: SellerGateway = {
  findActiveSeller: async (id) => (id === activeSeller.id ? activeSeller : null),
};
const activeCustomer = { id: 'cust-1', name: 'Joana Cliente' };
const customers: CustomerGateway = {
  findActiveCustomer: async (id) => (id === activeCustomer.id ? activeCustomer : null),
};

describe('CreateSaleUseCase', () => {
  let sales: InMemorySaleRepository;
  let inventory: FakeInventory;
  let useCase: CreateSaleUseCase;

  beforeEach(() => {
    sales = new InMemorySaleRepository();
    inventory = new FakeInventory({ roda: { price: 489_900, qty: 2 }, led: { price: 28_990, qty: 10 } });
    useCase = new CreateSaleUseCase(new FakeUnitOfWork(), sales, inventory, sellers, customers);
  });

  it('registra a venda com preço do estoque (não do cliente) e calcula a comissão', async () => {
    const sale = await useCase.execute({
      employeeId: 'emp-1',
      userId: 'user-1',
      items: [{ productId: 'roda', quantity: 1 }, { productId: 'led', quantity: 2 }],
    });

    expect(sale.totalCents).toBe(489_900 + 2 * 28_990);
    expect(sale.commissionCents).toBe(Math.round(sale.totalCents * 0.05));
    expect(inventory.stock.roda!.qty).toBe(1);
    expect(sales.saved).toHaveLength(1);
  });

  it('recusa vendedor inexistente ou inativo sem tocar no estoque', async () => {
    await expect(
      useCase.execute({ employeeId: 'emp-x', userId: 'u', items: [{ productId: 'led', quantity: 1 }] }),
    ).rejects.toThrow(/Vendedor/);
    expect(inventory.withdrawCalls).toHaveLength(0);
  });

  it('vincula a venda à conta do cliente, usando o nome da conta', async () => {
    const sale = await useCase.execute({
      employeeId: 'emp-1',
      customerId: 'cust-1',
      customerName: 'Nome digitado errado',
      userId: 'user-1',
      items: [{ productId: 'led', quantity: 1 }],
    });

    expect(sale.channel).toBe('STORE');
    expect(sale.customerId).toBe('cust-1');
    expect(sale.customerName).toBe('Joana Cliente');
  });

  it('recusa cliente inexistente sem tocar no estoque', async () => {
    await expect(
      useCase.execute({ employeeId: 'emp-1', customerId: 'x', userId: 'u', items: [{ productId: 'led', quantity: 1 }] }),
    ).rejects.toThrow(/Cliente/);
    expect(inventory.withdrawCalls).toHaveLength(0);
  });

  it('não grava a venda quando falta estoque', async () => {
    await expect(
      useCase.execute({ employeeId: 'emp-1', userId: 'u', items: [{ productId: 'roda', quantity: 3 }] }),
    ).rejects.toBeInstanceOf(BusinessRuleError);
    expect(sales.saved).toHaveLength(0);
  });
});
