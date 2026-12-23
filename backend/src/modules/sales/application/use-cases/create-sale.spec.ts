import { beforeEach, describe, expect, it } from 'vitest';
import { BusinessRuleError, ForbiddenError, ValidationError } from '../../../../shared/domain/errors.js';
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
  async findByIdempotencyKeyForUpdate() { return null; }
  async update() {}
  async list() { return { items: [], total: 0 }; }
  async customerSummary() { return { ordersCount: 0, totalSpentCents: 0, lastOrderAt: null }; }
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

/** Carlos é funcionário E tem login (user-carlos); Bia é outra vendedora. */
const carlos = { id: 'emp-1', name: 'Carlos', commissionRate: 5 };
const bia = { id: 'emp-2', name: 'Bia', commissionRate: 8 };
const sellers: SellerGateway = {
  findActiveSeller: async (id) => [carlos, bia].find((seller) => seller.id === id) ?? null,
  findActiveSellerByUserId: async (userId) => (userId === 'user-carlos' ? carlos : null),
};
const activeCustomer = { id: 'cust-1', name: 'Joana Cliente' };
const customers: CustomerGateway = {
  findActiveCustomer: async (id) => (id === activeCustomer.id ? activeCustomer : null),
};

const admin = { id: 'user-admin', role: 'ADMIN' as const };
const carlosLogin = { id: 'user-carlos', role: 'SELLER' as const };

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
      actor: admin,
      items: [{ productId: 'roda', quantity: 1 }, { productId: 'led', quantity: 2 }],
    });

    expect(sale.totalCents).toBe(489_900 + 2 * 28_990);
    expect(sale.commissionCents).toBe(Math.round(sale.totalCents * 0.05));
    expect(inventory.stock.roda!.qty).toBe(1);
    expect(sales.saved).toHaveLength(1);
  });

  describe('vendedor logado', () => {
    it('vende em seu próprio nome sem informar o vendedor', async () => {
      const sale = await useCase.execute({ actor: carlosLogin, items: [{ productId: 'led', quantity: 1 }] });

      expect(sale).toMatchObject({ employeeId: 'emp-1', sellerName: 'Carlos', createdBy: 'user-carlos' });
    });

    it('não lança venda em nome de outro vendedor (403)', async () => {
      await expect(
        useCase.execute({ actor: carlosLogin, employeeId: 'emp-2', items: [{ productId: 'led', quantity: 1 }] }),
      ).rejects.toBeInstanceOf(ForbiddenError);
      expect(inventory.withdrawCalls).toHaveLength(0);
    });

    it('login sem funcionário ligado não vende', async () => {
      await expect(
        useCase.execute({ actor: { id: 'user-solto', role: 'SELLER' }, items: [{ productId: 'led', quantity: 1 }] }),
      ).rejects.toThrow(/não está ligado a um funcionário/);
    });
  });

  it('admin precisa escolher o vendedor', async () => {
    await expect(useCase.execute({ actor: admin, items: [{ productId: 'led', quantity: 1 }] })).rejects.toBeInstanceOf(
      ValidationError,
    );
  });

  it('recusa vendedor inexistente ou inativo sem tocar no estoque', async () => {
    await expect(
      useCase.execute({ employeeId: 'emp-x', actor: admin, items: [{ productId: 'led', quantity: 1 }] }),
    ).rejects.toThrow(/Vendedor/);
    expect(inventory.withdrawCalls).toHaveLength(0);
  });

  it('vincula a venda à conta do cliente, usando o nome da conta', async () => {
    const sale = await useCase.execute({
      employeeId: 'emp-1',
      customerId: 'cust-1',
      customerName: 'Nome digitado errado',
      actor: admin,
      items: [{ productId: 'led', quantity: 1 }],
    });

    expect(sale.channel).toBe('STORE');
    expect(sale.customerId).toBe('cust-1');
    expect(sale.customerName).toBe('Joana Cliente');
  });

  it('recusa cliente inexistente sem tocar no estoque', async () => {
    await expect(
      useCase.execute({ employeeId: 'emp-1', customerId: 'x', actor: admin, items: [{ productId: 'led', quantity: 1 }] }),
    ).rejects.toThrow(/Cliente/);
    expect(inventory.withdrawCalls).toHaveLength(0);
  });

  it('não grava a venda quando falta estoque', async () => {
    await expect(
      useCase.execute({ employeeId: 'emp-1', actor: admin, items: [{ productId: 'roda', quantity: 3 }] }),
    ).rejects.toBeInstanceOf(BusinessRuleError);
    expect(sales.saved).toHaveLength(0);
  });
});
