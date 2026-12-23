import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AuthService } from '@core/auth/auth.service';
import { CartService } from './cart.service';
import type { CatalogProduct } from './store.models';

function product(overrides: Partial<CatalogProduct> = {}): CatalogProduct {
  return {
    id: 'p1',
    sku: 'FIL-001',
    name: 'Filtro de ar',
    description: null,
    category: 'Performance',
    brand: null,
    priceCents: 2500,
    available: true,
    maxQuantity: 5,
    imageVersion: null,
    vehicleSlugs: [],
    ...overrides,
  };
}

describe('CartService', () => {
  const user = signal<{ id: string } | null>({ id: 'u1' });

  function create(): CartService {
    const cart = TestBed.inject(CartService);
    TestBed.tick(); // roda o efeito que carrega o carrinho do usuário logado
    return cart;
  }

  /** Recarrega a página: serviço novo, mesmo navegador. */
  function reload(): CartService {
    TestBed.resetTestingModule();
    configure();
    return create();
  }

  function configure(): void {
    TestBed.configureTestingModule({
      providers: [{ provide: AuthService, useValue: { user: user.asReadonly() } }],
    });
  }

  beforeEach(() => {
    localStorage.clear();
    user.set({ id: 'u1' });
    configure();
  });

  describe('chave da tentativa de compra', () => {
    it('é a mesma ao repetir o envio, até depois de recarregar a página', () => {
      const cart = create();
      cart.add(product());
      const key = cart.checkoutKey();

      expect(cart.checkoutKey()).toBe(key);
      expect(reload().checkoutKey()).toBe(key);
    });

    it('muda quando o carrinho muda e depois da compra', () => {
      const cart = create();
      cart.add(product());
      const first = cart.checkoutKey();
      cart.setQuantity('p1', 2);
      const second = cart.checkoutKey();
      cart.clear();

      expect(new Set([first, second, cart.checkoutKey()]).size).toBe(3);
    });

    it('é de cada usuário', () => {
      const cart = create();
      const key = cart.checkoutKey();
      user.set({ id: 'u2' });
      TestBed.tick();

      expect(cart.checkoutKey()).not.toBe(key);
    });
  });

  it('acompanha o carrinho alterado em outra aba', () => {
    const cart = create();
    cart.add(product());

    localStorage.setItem('autoparts.cart.u1', '[]');
    window.dispatchEvent(new StorageEvent('storage', { key: 'autoparts.cart.u1' }));

    expect(cart.isEmpty()).toBe(true);
  });

  it('marca a falta de estoque sem mudar a quantidade pedida', () => {
    const cart = create();
    cart.add(product(), 3);
    expect(cart.hasShortage()).toBe(false);

    cart.refreshLine('p1', { maxQuantity: 1 });
    expect(cart.hasShortage()).toBe(true);
    expect(cart.quantityOf('p1')).toBe(3);

    cart.setQuantity('p1', 2);
    expect(cart.quantityOf('p1')).toBe(1);
    expect(cart.hasShortage()).toBe(false);
  });

  it('ao adicionar de novo, usa o limite atual do produto e não o guardado', () => {
    const cart = create();
    cart.add(product());
    cart.refreshLine('p1', { maxQuantity: 0 });

    cart.add(product({ maxQuantity: 4 }));

    expect(cart.quantityOf('p1')).toBe(2);
    expect(cart.hasShortage()).toBe(false);
  });
});
