import { Component, computed, input, output } from '@angular/core';
import { CentsPipe } from '@shared/pipes/cents.pipe';
import type { CatalogProduct } from '../store.models';

/** Paleta fixa por categoria: cada categoria ganha sempre a mesma cor no "banner" do card. */
const TONES = ['#ea580c', '#0f766e', '#4338ca', '#b45309', '#be123c', '#0369a1', '#4d7c0f', '#7c3aed'];

function toneFor(category: string): string {
  let hash = 0;
  for (const char of category) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return TONES[Math.abs(hash) % TONES.length]!;
}

/** Card de produto da vitrine. Não conhece o carrinho: só avisa que o cliente quer comprar. */
@Component({
  selector: 'app-product-card',
  imports: [CentsPipe],
  templateUrl: './product-card.html',
  styleUrl: './product-card.css',
})
export class ProductCard {
  readonly product = input.required<CatalogProduct>();
  /** Quantas unidades deste produto já estão no carrinho. */
  readonly inCart = input(0);
  readonly addToCart = output<CatalogProduct>();

  protected readonly tone = computed(() => toneFor(this.product().category));
  protected readonly reachedLimit = computed(() => this.inCart() >= this.product().maxQuantity);
}
