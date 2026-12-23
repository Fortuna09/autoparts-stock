import { describe, expect, it } from 'vitest';
import { BusinessRuleError, ValidationError } from '../../../shared/domain/errors.js';
import { calculateCommissionCents, Sale } from './sale.js';

const seller = { id: 'seller-1', name: 'Ana Souza', commissionRate: 6 };

const item = (productId: string, quantity: number, unitPriceCents: number) => ({
  productId,
  sku: productId.toUpperCase(),
  productName: `Produto ${productId}`,
  quantity,
  unitPriceCents,
});

describe('Sale', () => {
  it('calcula subtotal, total e comissão com a taxa do vendedor', () => {
    const sale = Sale.create({
      seller,
      createdBy: 'user-1',
      items: [item('a', 2, 10_000), item('b', 1, 5_050)],
    });

    expect(sale.items.map((i) => i.subtotalCents)).toEqual([20_000, 5_050]);
    expect(sale.totalCents).toBe(25_050);
    expect(sale.commissionRate).toBe(6);
    expect(sale.commissionCents).toBe(1_503); // 6% de 250,50 = 15,03
  });

  it('arredonda a comissão para o centavo mais próximo', () => {
    expect(calculateCommissionCents(12_345, 4.5)).toBe(556); // 555,525 -> 556
  });

  it('exige ao menos um item e proíbe produto repetido', () => {
    expect(() => Sale.create({ seller, createdBy: 'u', items: [] })).toThrow(ValidationError);
    expect(() =>
      Sale.create({ seller, createdBy: 'u', items: [item('a', 1, 100), item('a', 2, 100)] }),
    ).toThrow(/mais de uma vez/);
  });

  it('pedido online não tem vendedor nem comissão e pertence ao cliente', () => {
    const sale = Sale.createOnline({
      customer: { id: 'cust-1', name: 'Joana' },
      items: [item('a', 2, 10_000)],
    });

    expect(sale.channel).toBe('ONLINE');
    expect(sale.employeeId).toBeNull();
    expect(sale.sellerName).toBeNull();
    expect(sale.commissionCents).toBe(0);
    expect(sale.totalCents).toBe(20_000);
    expect(sale.createdBy).toBe('cust-1');
    expect(sale.customerId).toBe('cust-1');
  });

  it('reconhece os mesmos itens em qualquer ordem, e só com as mesmas quantidades', () => {
    const sale = Sale.create({ seller, createdBy: 'u', items: [item('a', 1, 100), item('b', 2, 100)] });
    const a = { productId: 'a', quantity: 1 };
    const b = { productId: 'b', quantity: 2 };

    expect(sale.hasSameItems([b, a])).toBe(true);
    expect(sale.hasSameItems([a])).toBe(false);
    expect(sale.hasSameItems([a, { ...b, quantity: 3 }])).toBe(false);
    expect(sale.hasSameItems([a, { ...b, productId: 'c' }])).toBe(false);
  });

  it('não permite cancelar duas vezes', () => {
    const sale = Sale.create({ seller, createdBy: 'u', items: [item('a', 1, 100)] });
    sale.cancel('admin', 'Cliente desistiu');
    expect(sale.status).toBe('CANCELLED');
    expect(() => sale.cancel('admin', 'De novo')).toThrow(BusinessRuleError);
  });
});
