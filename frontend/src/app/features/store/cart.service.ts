import { computed, DestroyRef, effect, inject, Injectable, signal } from '@angular/core';
import { AuthService } from '@core/auth/auth.service';
import type { CartLine, CatalogProduct } from './store.models';

const STORAGE_PREFIX = 'autoparts.cart.';
const CHECKOUT_PREFIX = 'autoparts.checkout.';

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

  private readonly checkoutStorageKey = computed(() => {
    const user = this.auth.user();
    return user ? CHECKOUT_PREFIX + user.id : null;
  });

  private readonly linesState = signal<CartLine[]>([]);
  /** Cópia em memória da chave de compra, para quando o navegador bloqueia o storage. */
  private attempt: string | null = null;

  readonly lines = this.linesState.asReadonly();
  readonly itemsCount = computed(() => this.linesState().reduce((sum, line) => sum + line.quantity, 0));
  readonly totalCents = computed(() =>
    this.linesState().reduce((sum, line) => sum + line.priceCents * line.quantity, 0),
  );
  readonly isEmpty = computed(() => this.linesState().length === 0);
  /** Algum item pede mais do que há em estoque: a compra seria recusada. */
  readonly hasShortage = computed(() => this.linesState().some((line) => line.quantity > line.maxQuantity));

  constructor() {
    // Ao trocar de usuário (login/logout), carrega o carrinho daquele usuário.
    effect(() => this.reload(this.storageKey()));

    // Outra aba comprou ou mexeu no carrinho: sem isto, esta poderia comprar os mesmos itens de novo.
    const onStorage = (event: StorageEvent) => {
      if (event.key !== null && event.key === this.storageKey()) this.reload(event.key);
    };
    window.addEventListener('storage', onStorage);
    inject(DestroyRef).onDestroy(() => window.removeEventListener('storage', onStorage));
  }

  /**
   * Identifica a tentativa de comprar ESTE carrinho. É a mesma ao repetir o envio (clique duplo,
   * internet que caiu, página recarregada) e muda quando o carrinho muda.
   */
  checkoutKey(): string {
    const storageKey = this.checkoutStorageKey();
    this.attempt = this.load(storageKey) ?? this.attempt ?? crypto.randomUUID();
    this.save(storageKey, this.attempt);
    return this.attempt;
  }

  add(product: CatalogProduct, quantity = 1): void {
    this.update((lines) => {
      const existing = lines.find((line) => line.productId === product.id);
      if (existing) {
        // O produto acabou de vir da API: o limite e o preço dele valem mais que os guardados.
        const { priceCents, maxQuantity } = product;
        return lines.map((line) =>
          line === existing
            ? { ...line, priceCents, maxQuantity, quantity: Math.min(line.quantity + quantity, maxQuantity) }
            : line,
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

  /** Preço e limite atuais. Não mexe na quantidade: quem decide levar menos é o cliente. */
  refreshLine(productId: string, current: Partial<Pick<CartLine, 'priceCents' | 'maxQuantity'>>): void {
    this.update((lines) => lines.map((line) => (line.productId === productId ? { ...line, ...current } : line)));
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
    this.attempt = null;
    this.save(this.checkoutStorageKey(), null);
    this.linesState.set(next);
    this.save(this.storageKey(), JSON.stringify(next));
  }

  private reload(storageKey: string | null): void {
    this.attempt = null;
    this.linesState.set(this.parse(this.load(storageKey)));
  }

  private parse(raw: string | null): CartLine[] {
    try {
      return raw ? (JSON.parse(raw) as CartLine[]) : [];
    } catch {
      return []; // conteúdo corrompido
    }
  }

  private load(key: string | null): string | null {
    try {
      return key && localStorage.getItem(key);
    } catch {
      return null; // modo privado ou storage bloqueado
    }
  }

  private save(key: string | null, value: string | null): void {
    if (!key) return;
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } catch {
      // Sem storage o carrinho continua funcionando, só não sobrevive a um recarregamento.
    }
  }
}
