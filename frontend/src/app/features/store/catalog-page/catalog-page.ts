import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { debounce, form, FormField } from '@angular/forms/signals';
import { RouterLink } from '@angular/router';
import { getErrorMessage } from '@core/api/api-error';
import { Pagination } from '@shared/components/pagination/pagination';
import { CartService } from '../cart.service';
import { CustomerProfileState } from '../customer-profile.state';
import { ProductCard } from '../product-card/product-card';
import { StoreHero } from '../store-hero/store-hero';
import type { CatalogProduct } from '../store.models';
import { StoreService } from '../store.service';

const PAGE_SIZE = 12;

/** Vitrine: busca com debounce, filtro por categoria e grade de produtos. */
@Component({
  selector: 'app-catalog-page',
  imports: [FormField, RouterLink, Pagination, ProductCard, StoreHero],
  templateUrl: './catalog-page.html',
  styleUrl: './catalog-page.css',
})
export class CatalogPage {
  private readonly store = inject(StoreService);
  protected readonly cart = inject(CartService);
  private readonly profile = inject(CustomerProfileState);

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

  protected readonly errorMessage = computed(() => {
    const error = this.catalog.error();
    return error ? getErrorMessage(error) : null;
  });

  /** Último produto adicionado, para o aviso rápido "adicionado ao carrinho". */
  protected readonly lastAdded = signal<string | null>(null);

  protected selectCategory(category: string): void {
    this.filters.update((filters) => ({ ...filters, category }));
  }

  protected add(product: CatalogProduct): void {
    this.cart.add(product);
    this.lastAdded.set(product.name);
  }
}
