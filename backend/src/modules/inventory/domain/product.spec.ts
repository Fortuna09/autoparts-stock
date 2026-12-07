import { describe, expect, it } from 'vitest';
import { InsufficientStockError, Product } from './product.js';

const makeProduct = (overrides: Partial<Parameters<typeof Product.create>[0]> = {}) =>
  Product.create({
    sku: 'esc-pont-inox',
    name: 'Ponteira Inox',
    category: 'Escapamento',
    priceCents: 38_990,
    costCents: 19_000,
    minStock: 5,
    initialStock: 10,
    ...overrides,
  });

describe('Product', () => {
  it('normaliza o SKU para maiúsculas', () => {
    expect(makeProduct().sku).toBe('ESC-PONT-INOX');
  });

  it('rejeita preço fracionado (valores sempre em centavos inteiros)', () => {
    expect(() => makeProduct({ priceCents: 10.5 })).toThrow(/Preço/);
  });

  it('dá baixa no estoque e sinaliza estoque baixo ao atingir o mínimo', () => {
    const product = makeProduct();
    product.decreaseStock(5);
    expect(product.stockQuantity).toBe(5);
    expect(product.isLowStock).toBe(true);
  });

  it('não permite estoque negativo', () => {
    const product = makeProduct({ initialStock: 2 });
    expect(() => product.decreaseStock(3)).toThrow(InsufficientStockError);
    expect(product.stockQuantity).toBe(2);
  });

  it('não altera o estoque pelo update cadastral', () => {
    const product = makeProduct();
    product.update({ name: 'Ponteira Inox Dupla', priceCents: 41_000 });
    expect(product.name).toBe('Ponteira Inox Dupla');
    expect(product.stockQuantity).toBe(10);
  });
});
