import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { AuthService } from '@core/auth/auth.service';
import type { CartLine, CatalogProduct } from './store.models';

const STORAGE_PREFIX = 'autoparts.cart.';

/**
 * Carrinho da loja online em signals. É só uma conveniência do navegador: fica salvo no
 * localStorage POR USUÁRIO (dois clientes no mesmo computador não veem o carrinho um do outro).
 * Preço e estoque de verdade são conferidos pela API no checkout.
 */
@Injectable({ providedIn: 'root' })
export class CartService {
  private readonly auth = inject(AuthService);
  private readonly storageKey = computed(() => {
    const user = this.auth.user();
    return user ? STORAGE_PREFIX + user.id : null;
  });

  private readonly linesState = signal<CartLine[]>([]);

  readonly lines = this.linesState.asReadonly();
  readonly itemsCount = computed(() => this.linesState().reduce((sum, line) => sum + line.quantity, 0));
  readonly totalCents = computed(() =>
    this.linesState().reduce((sum, line) => sum + line.priceCents * line.quantity, 0),
  );
  readonly isEmpty = computed(() => this.linesState().length === 0);

  constructor() {
    // Ao trocar de usuário (login/logout), carrega o carrinho daquele usuário.
    effect(() => this.linesState.set(this.read(this.storageKey())));
  }

  add(product: CatalogProduct, quantity = 1): void {
    this.update((lines) => {
      const existing = lines.find((line) => line.productId === product.id);
      if (existing) {
        return lines.map((line) =>
          line === existing ? { ...line, quantity: Math.min(line.quantity + quantity, line.maxQuantity) } : line,
        );
      }
      return [
        ...lines,
        {
          productId: product.id,
          sku: product.sku,
          name: product.name,
          priceCents: product.priceCents,
          quantity: Math.min(quantity, product.maxQuantity),
          maxQuantity: product.maxQuantity,
        },
      ];
    });
  }

  setQuantity(productId: string, quantity: number): void {
    this.update((lines) =>
      lines.map((line) =>
        line.productId === productId
          ? { ...line, quantity: Math.max(1, Math.min(Math.floor(quantity) || 1, line.maxQuantity)) }
          : line,
      ),
    );
  }

  quantityOf(productId: string): number {
    return this.linesState().find((line) => line.productId === productId)?.quantity ?? 0;
  }

  remove(productId: string): void {
    this.update((lines) => lines.filter((line) => line.productId !== productId));
  }

  clear(): void {
    this.update(() => []);
  }

  private update(change: (lines: CartLine[]) => CartLine[]): void {
    const next = change(this.linesState());
    this.linesState.set(next);
    this.write(next);
  }

  private read(key: string | null): CartLine[] {
    if (!key) return [];
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as CartLine[]) : [];
    } catch {
      return []; // modo privado, storage bloqueado ou conteúdo corrompido
    }
  }

  private write(lines: CartLine[]): void {
    const key = this.storageKey();
    if (!key) return;
    try {
      localStorage.setItem(key, JSON.stringify(lines));
    } catch {
      // Sem storage o carrinho continua funcionando, só não sobrevive a um recarregamento.
    }
  }
}
