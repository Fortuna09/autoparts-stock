import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AuthService } from '@core/auth/auth.service';
import { SaleDraft, type DraftProduct } from './sale-draft.service';

function product(overrides: Partial<DraftProduct> = {}): DraftProduct {
  return {
    id: 'p1',
    sku: 'FIL-001',
    name: 'Filtro de óleo',
    category: 'Filtros',
    brand: 'Mann',
    priceCents: 2500,
    stockQuantity: 5,
    imageVersion: null,
    ...overrides,
  };
}

describe('SaleDraft', () => {
  const user = signal<{ id: string } | null>({ id: 'u1' });

  function create(): SaleDraft {
    const draft = TestBed.inject(SaleDraft);
    TestBed.tick(); // roda o efeito que carrega a venda do usuário logado
    return draft;
  }

  beforeEach(() => {
    sessionStorage.clear();
    user.set({ id: 'u1' });
    TestBed.configureTestingModule({
      providers: [{ provide: AuthService, useValue: { user: user.asReadonly() } }],
    });
  });

  it('começa vazia', () => {
    const draft = create();
    expect(draft.isEmpty()).toBe(true);
    expect(draft.totalCents()).toBe(0);
  });

  it('adiciona produtos e soma total e unidades', () => {
    const draft = create();
    draft.add(product(), 2);
    draft.add(product({ id: 'p2', priceCents: 1000 }));

    expect(draft.lines().length).toBe(2);
    expect(draft.unitsCount()).toBe(3);
    expect(draft.totalCents()).toBe(2 * 2500 + 1000);
  });

  it('adicionar de novo o mesmo produto soma na linha existente, sem passar do estoque', () => {
    const draft = create();
    draft.add(product({ stockQuantity: 3 }), 2);
    draft.add(product({ stockQuantity: 3 }), 2);

    expect(draft.lines().length).toBe(1);
    expect(draft.quantityOf('p1')).toBe(3);
  });

  it('atualiza preço e estoque da linha com o produto mais recente da busca', () => {
    const draft = create();
    draft.add(product({ priceCents: 2500 }));
    draft.add(product({ priceCents: 3000 }));

    expect(draft.lines()[0]?.product.priceCents).toBe(3000);
  });

  it('ignora produto sem estoque', () => {
    const draft = create();
    draft.add(product({ stockQuantity: 0 }));
    expect(draft.isEmpty()).toBe(true);
  });

  it('setQuantity mantém a quantidade entre 1 e o estoque e trata valor inválido', () => {
    const draft = create();
    draft.add(product({ stockQuantity: 4 }));

    draft.setQuantity('p1', 99);
    expect(draft.quantityOf('p1')).toBe(4);
    draft.setQuantity('p1', 0);
    expect(draft.quantityOf('p1')).toBe(1);
    draft.setQuantity('p1', Number.NaN);
    expect(draft.quantityOf('p1')).toBe(1);
    draft.setQuantity('p1', 2.9);
    expect(draft.quantityOf('p1')).toBe(2);
  });

  it('decrement tira uma unidade e remove a linha ao chegar em zero', () => {
    const draft = create();
    draft.add(product(), 2);

    draft.decrement('p1');
    expect(draft.quantityOf('p1')).toBe(1);
    draft.decrement('p1');
    expect(draft.isEmpty()).toBe(true);
  });

  it('remove e limpa', () => {
    const draft = create();
    draft.add(product());
    draft.add(product({ id: 'p2' }));

    draft.remove('p1');
    expect(draft.lines().map((line) => line.product.id)).toEqual(['p2']);
    draft.clear();
    expect(draft.isEmpty()).toBe(true);
  });

  it('cada usuário tem a própria venda em andamento', () => {
    const draft = create();
    draft.add(product(), 2);

    user.set({ id: 'u2' });
    TestBed.tick();
    expect(draft.isEmpty()).toBe(true);

    user.set({ id: 'u1' });
    TestBed.tick();
    expect(draft.quantityOf('p1')).toBe(2);
  });

  it('sem usuário logado não guarda nada', () => {
    user.set(null);
    const draft = create();
    draft.add(product());
    expect(sessionStorage.length).toBe(0);
  });
});
