import type { CatalogProduct } from '../store.models';
import { pickHighlights } from './highlights';

function product(sku: string, category: string, changes: Partial<CatalogProduct> = {}): CatalogProduct {
  return {
    id: sku,
    sku,
    name: sku,
    description: null,
    category,
    brand: null,
    priceCents: 1000,
    available: true,
    maxQuantity: 5,
    imageVersion: 1,
    vehicleSlugs: [],
    ...changes,
  };
}

const skusOf = (products: CatalogProduct[]) => products.map((item) => item.sku);

describe('pickHighlights', () => {
  it('segue a ordem dos SKUs da vitrine, não a da API', () => {
    const products = [product('A', 'Freios'), product('B', 'Rodas'), product('C', 'Visual')];
    expect(skusOf(pickHighlights(products, ['C', 'A'], 2))).toEqual(['C', 'A']);
  });

  it('troca o SKU esgotado por um produto de outra categoria, com foto primeiro', () => {
    const products = [
      product('FREIO', 'Freios'),
      product('RODA', 'Rodas', { available: false }),
      product('FREIO-2', 'Freios'),
      product('SEM-FOTO', 'Interior', { imageVersion: null }),
      product('COM-FOTO', 'Visual'),
    ];
    expect(skusOf(pickHighlights(products, ['FREIO', 'RODA'], 2))).toEqual(['FREIO', 'COM-FOTO']);
  });

  it('devolve menos cards quando não há produtos suficientes', () => {
    expect(pickHighlights([], ['A'], 4)).toEqual([]);
  });
});
