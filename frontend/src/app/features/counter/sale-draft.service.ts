import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { AuthService } from '@core/auth/auth.service';
import type { Product } from '@features/inventory/product.models';

const STORAGE_PREFIX = 'autoparts.sale-draft.';

/** O mínimo do produto para listar e somar a venda sem buscar o catálogo de novo. */
export type DraftProduct = Pick<
  Product,
  'id' | 'sku' | 'name' | 'category' | 'brand' | 'priceCents' | 'stockQuantity' | 'imageVersion'
>;

export interface DraftLine {
  product: DraftProduct;
  quantity: number;
}

/**
 * Venda em andamento no balcão, em signals: a página de Produtos adiciona itens e a de Nova venda
 * os confirma. Fica no sessionStorage POR USUÁRIO — sobrevive a um recarregamento da página, mas
 * não a um novo dia de trabalho (o preço e o estoque guardados envelhecem). Preço e estoque de
 * verdade são conferidos pela API ao confirmar a venda.
 */
@Injectable({ providedIn: 'root' })
export class SaleDraft {
  private readonly auth = inject(AuthService);
  private readonly storageKey = computed(() => {
    const user = this.auth.user();
    return user ? STORAGE_PREFIX + user.id : null;
  });

  private readonly linesState = signal<DraftLine[]>([]);

  readonly lines = this.linesState.asReadonly();
  readonly isEmpty = computed(() => this.linesState().length === 0);
  /** Quantidade de unidades (somando as quantidades de todas as linhas). */
  readonly unitsCount = computed(() => this.linesState().reduce((sum, line) => sum + line.quantity, 0));
  readonly totalCents = computed(() =>
    this.linesState().reduce((sum, line) => sum + line.product.priceCents * line.quantity, 0),
  );

  constructor() {
    // Ao trocar de usuário (login/logout), carrega a venda em andamento daquele usuário.
    effect(() => this.linesState.set(this.read(this.storageKey())));
  }

  /** Adiciona unidades; se o produto já está na venda, soma (sem passar do estoque conhecido). */
  add(product: DraftProduct, quantity = 1): void {
    if (product.stockQuantity < 1) return;
    this.update((lines) => {
      const existing = lines.find((line) => line.product.id === product.id);
      if (!existing) {
        return [...lines, { product, quantity: clamp(quantity, product.stockQuantity) }];
      }
      // O produto que chega é mais novo (veio da busca agora): atualiza preço e estoque da linha.
      return lines.map((line) =>
        line === existing ? { product, quantity: clamp(line.quantity + quantity, product.stockQuantity) } : line,
      );
    });
  }

  setQuantity(productId: string, quantity: number): void {
    this.update((lines) =>
      lines.map((line) =>
        line.product.id === productId ? { ...line, quantity: clamp(quantity, line.product.stockQuantity) } : line,
      ),
    );
  }

  quantityOf(productId: string): number {
    return this.linesState().find((line) => line.product.id === productId)?.quantity ?? 0;
  }

  /** Tira uma unidade; ao chegar em zero, a linha sai da venda. */
  decrement(productId: string): void {
    const current = this.quantityOf(productId);
    if (current <= 1) this.remove(productId);
    else this.setQuantity(productId, current - 1);
  }

  remove(productId: string): void {
    this.update((lines) => lines.filter((line) => line.product.id !== productId));
  }

  clear(): void {
    this.update(() => []);
  }

  private update(change: (lines: DraftLine[]) => DraftLine[]): void {
    const next = change(this.linesState());
    this.linesState.set(next);
    this.write(next);
  }

  private read(key: string | null): DraftLine[] {
    if (!key) return [];
    try {
      const raw = sessionStorage.getItem(key);
      return raw ? (JSON.parse(raw) as DraftLine[]) : [];
    } catch {
      return []; // storage bloqueado ou conteúdo corrompido
    }
  }

  private write(lines: DraftLine[]): void {
    const key = this.storageKey();
    if (!key) return;
    try {
      sessionStorage.setItem(key, JSON.stringify(lines));
    } catch {
      // Sem storage a venda continua funcionando, só não sobrevive a um recarregamento.
    }
  }
}

/** Quantidade inteira entre 1 e o estoque; valor inválido (NaN, vazio) vira 1. */
function clamp(quantity: number, stock: number): number {
  const whole = Math.floor(quantity);
  return Math.max(1, Math.min(Number.isFinite(whole) ? whole : 1, stock));
}
