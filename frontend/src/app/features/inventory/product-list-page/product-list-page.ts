import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { debounce, form, FormField } from '@angular/forms/signals';
import { RouterLink } from '@angular/router';
import { getErrorMessage } from '@core/api/api-error';
import { AuthService } from '@core/auth/auth.service';
import { CentsPipe } from '@shared/pipes/cents.pipe';
import { Pagination } from '@shared/components/pagination/pagination';
import type { ProductFilters } from '../product.models';
import { ProductImage } from '@shared/components/product-image/product-image';
import { productImageUrl, ProductsService } from '../products.service';

type FilterModel = Omit<ProductFilters, 'page' | 'pageSize'>;

const PAGE_SIZE = 15;

@Component({
  selector: 'app-product-list-page',
  imports: [FormField, RouterLink, CentsPipe, Pagination, ProductImage],
  templateUrl: './product-list-page.html',
  styleUrl: './product-list-page.css',
})
export class ProductListPage {
  private readonly products = inject(ProductsService);
  protected readonly imageUrl = productImageUrl;
  protected readonly auth = inject(AuthService);

  /** Filtros também são um Signal Form — sem validação, mas com debounce na busca. */
  protected readonly filters = signal<FilterModel>({
    search: '',
    category: '',
    lowStock: false,
    includeInactive: false,
  });
  protected readonly filtersForm = form(this.filters, (path) => {
    // O modelo só é atualizado 350ms depois que o usuário para de digitar => menos requisições.
    debounce(path.search, 350);
  });

  /** linkedSignal: volta para a página 1 sempre que os filtros mudam, mas continua "setável". */
  protected readonly page = linkedSignal({ source: this.filters, computation: () => 1 });

  protected readonly productsResource = this.products.listResource(() => ({
    ...this.filters(),
    page: this.page(),
    pageSize: PAGE_SIZE,
  }));
  protected readonly categories = this.products.categoriesResource();
  protected readonly vehicles = this.products.vehiclesResource();
  private readonly vehicleNames = computed(
    () => new Map(this.vehicles.value().models.map((model) => [model.slug, model.name])),
  );

  protected readonly errorMessage = computed(() => {
    const error = this.productsResource.error();
    return error ? getErrorMessage(error) : null;
  });

  /** "Gol · Fox" ou "Genérica" (sem modelo específico). */
  protected fitsLabel(vehicleSlugs: readonly string[]): string {
    if (vehicleSlugs.length === 0) return 'Genérica';
    const names = this.vehicleNames();
    return vehicleSlugs.map((slug) => names.get(slug) ?? slug).join(' · ');
  }
}
