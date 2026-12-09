import { Component, computed, input } from '@angular/core';
import { ProductImage } from '@shared/components/product-image/product-image';
import type { CatalogProduct } from '../store.models';
import { catalogImageUrl } from '../store.service';

interface HeroTile {
  key: string;
  name: string;
  category: string;
  src: string | null;
}

/** Sem produtos com foto ainda: mostra as ilustrações dessas categorias. */
const FALLBACK_CATEGORIES = ['Rodas', 'Iluminação', 'Suspensão'];

/**
 * Banner principal da vitrine. A busca vem de fora por projeção de conteúdo
 * (<app-store-hero> ...campo de busca... </app-store-hero>): o banner só cuida do visual.
 * A colagem à direita usa fotos reais de produtos em destaque (`featured`).
 */
@Component({
  selector: 'app-store-hero',
  imports: [ProductImage],
  templateUrl: './store-hero.html',
  styleUrl: './store-hero.css',
})
export class StoreHero {
  /** Primeiro nome do cliente, para a saudação. */
  readonly firstName = input('');
  /** Produtos com foto para a colagem (usa os 3 primeiros). */
  readonly featured = input<CatalogProduct[]>([]);

  protected readonly tiles = computed<HeroTile[]>(() => {
    const withPhoto = this.featured().filter((product) => product.imageVersion !== null);
    if (withPhoto.length >= 3) {
      return withPhoto.slice(0, 3).map((product) => ({
        key: product.id,
        name: product.name,
        category: product.category,
        src: catalogImageUrl(product),
      }));
    }
    return FALLBACK_CATEGORIES.map((category) => ({ key: category, name: category, category, src: null }));
  });
}
