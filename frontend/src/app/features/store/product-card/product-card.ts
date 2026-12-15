import { Component, computed, input, output } from '@angular/core';
import { ProductImage } from '@shared/components/product-image/product-image';
import { CentsPipe } from '@shared/pipes/cents.pipe';
import type { CatalogProduct } from '../store.models';
import { catalogImageUrl } from '../store.service';

/**
 * Card de produto da vitrine, como um carro no grid: número de corrida no "roundel", fita
 * zebrada quando esgotado. Não conhece o carrinho: só avisa que o cliente quer comprar.
 */
@Component({
  selector: 'app-product-card',
  imports: [CentsPipe, ProductImage],
  templateUrl: './product-card.html',
  styleUrl: './product-card.css',
})
export class ProductCard {
  readonly product = input.required<CatalogProduct>();
  /** Posição no grid (vira o número de corrida: 1 -> "01"). */
  readonly number = input<number | null>(null);
  /** Nomes dos carros em que a peça serve; vazio = genérica (qualquer carro). */
  readonly fits = input<string[]>([]);
  /** Quantas unidades deste produto já estão no carrinho. */
  readonly inCart = input(0);
  readonly addToCart = output<CatalogProduct>();

  protected readonly imageUrl = computed(() => catalogImageUrl(this.product()));
  protected readonly reachedLimit = computed(() => this.inCart() >= this.product().maxQuantity);
  protected readonly raceNumber = computed(() => {
    const value = this.number();
    return value === null ? null : String(value).padStart(2, '0');
  });
}
