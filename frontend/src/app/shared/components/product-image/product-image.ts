import { Component, computed, input, signal } from '@angular/core';
import { ProductIllustration } from '../product-illustration/product-illustration';

/**
 * Imagem do produto: a foto enviada pelo admin ou, sem foto (ou se ela falhar ao carregar),
 * a ilustração da categoria. Ocupa 100% do espaço do pai — quem usa define o tamanho.
 */
@Component({
  selector: 'app-product-image',
  imports: [ProductIllustration],
  templateUrl: './product-image.html',
  styleUrl: './product-image.css',
})
export class ProductImage {
  readonly src = input<string | null>(null);
  readonly category = input.required<string>();
  readonly name = input.required<string>();

  protected readonly failedSrc = signal<string | null>(null);
  protected readonly showPhoto = computed(() => !!this.src() && this.src() !== this.failedSrc());
}
