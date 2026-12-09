import { Component, input } from '@angular/core';
import { ProductIllustration } from '@shared/components/product-illustration/product-illustration';

/**
 * Banner principal da vitrine. A busca vem de fora por projeção de conteúdo
 * (<app-store-hero> ...campo de busca... </app-store-hero>): o banner só cuida do visual.
 */
@Component({
  selector: 'app-store-hero',
  imports: [ProductIllustration],
  templateUrl: './store-hero.html',
  styleUrl: './store-hero.css',
})
export class StoreHero {
  /** Primeiro nome do cliente, para a saudação. */
  readonly firstName = input('');

  protected readonly highlights = ['Rodas', 'Iluminação', 'Suspensão'];
}
