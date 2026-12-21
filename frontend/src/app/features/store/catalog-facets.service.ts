import { computed, inject, Injectable } from '@angular/core';
import type { CatalogProduct, VehicleList } from './store.models';
import { StoreService } from './store.service';

const NO_VEHICLES: VehicleList = { models: [], genericCount: 0, totalCount: 0 };

/**
 * Categorias e modelos de carro da loja, buscados UMA vez e compartilhados entre o menu do
 * cabeçalho, a página inicial e a de produtos. Se a API falhar, ficam vazios (`value()` de um
 * resource com erro lança exceção, por isso o `hasValue()` antes).
 */
@Injectable({ providedIn: 'root' })
export class CatalogFacets {
  private readonly store = inject(StoreService);
  private readonly categoriesResource = this.store.categoriesResource();
  private readonly vehiclesResource = this.store.vehiclesResource();

  readonly categories = computed(() => (this.categoriesResource.hasValue() ? this.categoriesResource.value() : []));
  readonly vehicles = computed(() => (this.vehiclesResource.hasValue() ? this.vehiclesResource.value() : NO_VEHICLES));

  /** slug -> "Gol". */
  private readonly vehicleNames = computed(
    () => new Map(this.vehicles().models.map((model) => [model.slug, model.name])),
  );

  vehicleName(slug: string): string | undefined {
    return this.vehicleNames().get(slug);
  }

  /** Nomes dos carros em que a peça serve (vazio = genérica). */
  fitsOf(product: CatalogProduct): string[] {
    return product.vehicleSlugs.map((slug) => this.vehicleName(slug) ?? slug);
  }
}
