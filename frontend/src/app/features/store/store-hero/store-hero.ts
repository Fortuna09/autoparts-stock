import { Component, computed, input, output } from '@angular/core';
import { ProductImage } from '@shared/components/product-image/product-image';
import { CentsPipe } from '@shared/pipes/cents.pipe';
import type { CatalogProduct } from '../store.models';
import { catalogImageUrl } from '../store.service';

/**
 * Banner da vitrine em forma de cartaz de pit lane: manchete enorme, busca (projetada de fora:
 * <app-store-hero> ...campo... </app-store-hero>) e o produto em destaque com número de corrida.
 */
@Component({
  selector: 'app-store-hero',
  imports: [ProductImage, CentsPipe],
  templateUrl: './store-hero.html',
  styleUrl: './store-hero.css',
})
export class StoreHero {
  /** Primeiro nome do cliente, para a saudação. */
  readonly firstName = input('');
  /** Produtos candidatos a destaque (usa o primeiro com foto). */
  readonly featured = input<CatalogProduct[]>([]);
  /** "Quero essa": o cliente quer o produto em destaque (a vitrine decide se pede login). */
  readonly pick = output<CatalogProduct>();

  protected readonly spotlight = computed(() => {
    const products = this.featured();
    return products.find((product) => product.imageVersion !== null && product.available) ?? products[0] ?? null;
  });

  protected readonly spotlightImage = computed(() => {
    const product = this.spotlight();
    return product ? catalogImageUrl(product) : null;
  });
}
