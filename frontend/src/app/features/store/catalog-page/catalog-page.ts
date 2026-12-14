import { Component, computed, effect, inject, input, linkedSignal, signal, untracked } from '@angular/core';
import { debounce, form, FormField } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { getErrorMessage } from '@core/api/api-error';
import { AuthService } from '@core/auth/auth.service';
import { Pagination } from '@shared/components/pagination/pagination';
import { CartService } from '../cart.service';
import { CustomerProfileState } from '../customer-profile.state';
import { LoginPromptState } from '../login-prompt/login-prompt.state';
import { ProductCard } from '../product-card/product-card';
import { StoreHero } from '../store-hero/store-hero';
import type { CatalogProduct } from '../store.models';
import { StoreService } from '../store.service';

const PAGE_SIZE = 12;

/**
 * Vitrine (pública): busca com debounce, filtro por categoria e grade de produtos.
 * O visitante navega à vontade; ao tentar comprar, vê o popup de entrar/criar conta.
 */
@Component({
  selector: 'app-catalog-page',
  imports: [FormField, RouterLink, Pagination, ProductCard, StoreHero],
  templateUrl: './catalog-page.html',
  styleUrl: './catalog-page.css',
})
export class CatalogPage {
  private readonly store = inject(StoreService);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  protected readonly cart = inject(CartService);
  private readonly profile = inject(CustomerProfileState);

  /** Número de corrida do card: a posição dele no grid inteiro (01, 02... continua na página 2). */
  protected raceNumber(index: number): number {
    return (this.page() - 1) * PAGE_SIZE + index + 1;
  }

  /** `?comprar=<id>`: produto que o visitante escolheu antes de entrar (volta do login). */
  readonly comprar = input<string>();

  /** Saudação do banner: primeiro nome do cliente. */
  protected readonly firstName = computed(() => this.profile.displayName().split(' ')[0] ?? '');

  protected readonly filters = signal({ search: '', category: '' });
  protected readonly filtersForm = form(this.filters, (path) => debounce(path.search, 350));
  protected readonly page = linkedSignal({ source: this.filters, computation: () => 1 });

  protected readonly catalog = this.store.catalogResource(() => ({
    ...this.filters(),
    page: this.page(),
    pageSize: PAGE_SIZE,
  }));
  protected readonly categories = this.store.categoriesResource();

  /**
   * Destaques do banner: a PRIMEIRA página que carregou, guardada. linkedSignal com `previous`
   * mantém o valor quando o cliente filtra — o banner não troca de foto a cada busca.
   */
  protected readonly featured = linkedSignal<CatalogProduct[] | null, CatalogProduct[]>({
    source: () => (this.catalog.hasValue() ? this.catalog.value().items : null),
    computation: (items, previous) => (previous?.value.length ? previous.value : (items ?? [])),
  });

  protected readonly errorMessage = computed(() => {
    const error = this.catalog.error();
    return error ? getErrorMessage(error) : null;
  });

  /** Último produto adicionado, para o aviso rápido "adicionado ao carrinho". */
  protected readonly lastAdded = signal<string | null>(null);
  /** Popup de login (fica no StoreShell): aberto quando o visitante tenta comprar. */
  private readonly loginPrompt = inject(LoginPromptState);

  constructor() {
    effect(() => {
      const productId = this.comprar();
      if (productId && this.auth.isCustomer()) untracked(() => void this.addAfterLogin(productId));
    });
  }

  protected selectCategory(category: string): void {
    this.filters.update((filters) => ({ ...filters, category }));
  }

  protected add(product: CatalogProduct): void {
    if (!this.auth.isAuthenticated()) {
      this.loginPrompt.forProduct(product);
      return;
    }
    this.cart.add(product);
    this.lastAdded.set(product.name);
  }

  /** Busca o produto de novo (preço e estoque atuais), põe no carrinho e limpa o `?comprar`. */
  private async addAfterLogin(productId: string): Promise<void> {
    try {
      const product = await this.store.getProduct(productId);
      if (product.available && this.cart.quantityOf(product.id) === 0) {
        this.cart.add(product);
        this.lastAdded.set(product.name);
      }
    } catch {
      // Produto saiu da vitrine nesse meio-tempo: só segue sem adicionar.
    }
    await this.router.navigate([], { queryParams: { comprar: null }, queryParamsHandling: 'merge', replaceUrl: true });
  }
}
