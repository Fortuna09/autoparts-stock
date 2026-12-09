import { afterNextRender, Component, computed, ElementRef, inject, linkedSignal, signal, viewChild } from '@angular/core';
import { debounce, form, FormField } from '@angular/forms/signals';
import { RouterLink } from '@angular/router';
import { getErrorMessage } from '@core/api/api-error';
import type { Product } from '@features/inventory/product.models';
import { productImageUrl, ProductsService } from '@features/inventory/products.service';
import { Pagination } from '@shared/components/pagination/pagination';
import { ProductImage } from '@shared/components/product-image/product-image';
import { CentsPipe } from '@shared/pipes/cents.pipe';
import { SaleDraft } from '../sale-draft.service';

const PAGE_SIZE = 12;

/**
 * Produtos do vendedor: uma busca só, feita para achar a peça rápido e jogá-la na venda em
 * andamento. Sem custo, sem estoque mínimo e sem edição — quem cadastra produto é o admin.
 */
@Component({
  selector: 'app-product-search-page',
  imports: [FormField, RouterLink, Pagination, ProductImage, CentsPipe],
  templateUrl: './product-search-page.html',
  styleUrl: './product-search-page.css',
})
export class ProductSearchPage {
  private readonly products = inject(ProductsService);
  protected readonly draft = inject(SaleDraft);
  protected readonly imageUrl = productImageUrl;

  private readonly searchInput = viewChild.required<ElementRef<HTMLInputElement>>('searchInput');

  protected readonly filters = signal({ search: '', category: '' });
  protected readonly filtersForm = form(this.filters, (path) => debounce(path.search, 300));
  /** Volta para a página 1 sempre que a busca ou a categoria mudam. */
  protected readonly page = linkedSignal({ source: this.filters, computation: () => 1 });

  protected readonly results = this.products.listResource(() => ({
    ...this.filters(),
    lowStock: false,
    includeInactive: false,
    page: this.page(),
    pageSize: PAGE_SIZE,
  }));
  protected readonly categories = this.products.categoriesResource();

  protected readonly errorMessage = computed(() => {
    const error = this.results.error();
    return error ? getErrorMessage(error) : null;
  });

  constructor() {
    // O foco já cai na busca: no balcão o vendedor chega aqui para digitar.
    afterNextRender(() => this.searchInput().nativeElement.focus());
  }

  protected selectCategory(category: string): void {
    this.filters.update((filters) => ({ ...filters, category }));
  }

  protected add(product: Product): void {
    this.draft.add(product);
  }

  protected canAddMore(product: Product): boolean {
    return this.draft.quantityOf(product.id) < product.stockQuantity;
  }
}
