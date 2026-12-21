import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { getErrorMessage } from '@core/api/api-error';
import { AddToCart } from '../add-to-cart.service';
import { CartService } from '../cart.service';
import { CatalogFacets } from '../catalog-facets.service';
import { Garage } from '../garage.service';
import { ProductCard } from '../product-card/product-card';
import { StoreHero } from '../store-hero/store-hero';
import { CATALOG_PATH } from '../store-location.service';
import type { CatalogProduct } from '../store.models';
import { StoreService } from '../store.service';
import { HIGHLIGHT_SKUS, pickHighlights } from './highlights';

const CARDS = 4;

/**
 * Página inicial da loja (pública): banner, o que a loja garante, peças em destaque com atalho
 * por categoria e a chamada para buscar pelo carro.
 */
@Component({
  selector: 'app-home-page',
  imports: [RouterLink, ProductCard, StoreHero],
  templateUrl: './home-page.html',
  styleUrl: './home-page.css',
})
export class HomePage {
  private readonly store = inject(StoreService);
  protected readonly facets = inject(CatalogFacets);
  protected readonly shopping = inject(AddToCart);
  protected readonly cart = inject(CartService);
  private readonly garage = inject(Garage);

  protected readonly catalogPath = CATALOG_PATH;

  /** Categoria escolhida nas pílulas ("" = destaques). */
  protected readonly category = signal('');

  private readonly catalog = this.store.catalogResource(() => ({
    search: '',
    category: this.category(),
    vehicle: '',
    page: 1,
    // Destaques: a primeira página inteira (máximo da API), para achar os SKUs da vitrine.
    pageSize: this.category() ? CARDS : 100,
  }));

  /** Enquanto a categoria nova carrega, mantém os cards anteriores: a página não "pula". */
  protected readonly products = linkedSignal<CatalogProduct[] | null, CatalogProduct[]>({
    source: () => {
      if (!this.catalog.hasValue()) return null;
      const items = this.catalog.value().items;
      return this.category() ? items : pickHighlights(items, HIGHLIGHT_SKUS, CARDS);
    },
    computation: (items, previous) => items ?? previous?.value ?? [],
  });
  protected readonly loading = this.catalog.isLoading;
  protected readonly errorMessage = computed(() => {
    const error = this.catalog.error();
    return error ? getErrorMessage(error) : null;
  });

  /** Último carro escolhido, para voltar direto às peças dele. */
  protected readonly savedCar = computed(() => {
    const slug = this.garage.vehicle();
    const name = this.facets.vehicleName(slug);
    return name ? { slug, name } : null;
  });
}
